//! Ядро нейросети: контекстная N-граммная матрица весов,
//! механизм внимания к последним токенам и сэмплирование
//! с температурой.

use serde::{Deserialize, Serialize};
use std::cell::Cell;
use std::collections::{HashMap, HashSet};

use crate::tokenizer::tokenize;

pub const BOS: &str = "‹start›";
pub const CONTEXT_SIZE: usize = 3;

const ATTENTION_WEIGHTS: [f32; 3] = [1.0, 0.62, 0.38];

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ModelStats {
    pub neurons: usize,
    pub synapses: usize,
    pub tokens: usize,
    pub contexts: usize,
    pub steps: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EdgePayload {
    pub context: Vec<String>,
    pub next: String,
    pub weight: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModelPayload {
    pub format: String,
    pub version: u32,
    pub context_size: usize,
    pub vocab: HashMap<String, f32>,
    pub edges: Vec<EdgePayload>,
    pub total_tokens: usize,
    pub steps: usize,
}

/// Самоуобучающаяся модель.
pub struct SelfLearningNet {
    context_size: usize,
    contexts: HashMap<String, HashMap<String, f32>>,
    context_index: HashMap<String, HashSet<String>>,
    vocab: HashMap<String, f32>,
    total_tokens: usize,
    steps: usize,
    rng: Cell<u64>,
}

impl SelfLearningNet {
    pub fn new() -> Self {
        Self::with_context_size(CONTEXT_SIZE)
    }

    pub fn with_context_size(context_size: usize) -> Self {
        Self {
            context_size: context_size.clamp(1, 6),
            contexts: HashMap::new(),
            context_index: HashMap::new(),
            vocab: HashMap::new(),
            total_tokens: 0,
            steps: 0,
            rng: Cell::new(0x9E3779B97F4A7C15),
        }
    }

    pub fn context_size(&self) -> usize {
        self.context_size
    }

    /// Обучает модель на тексте.
    pub fn train(&mut self, text: &str) -> ModelStats {
        let tokens = tokenize(text);
        if tokens.is_empty() {
            return self.get_stats();
        }

        for token in &tokens {
            *self.vocab.entry(token.clone()).or_insert(0.0) += 1.0;
        }

        for segment in segment_tokens(&tokens) {
            let mut padded: Vec<String> = vec![BOS.to_string(); self.context_size];
            padded.extend(segment);

            for index in self.context_size..padded.len() {
                let context = padded[index - self.context_size..index].to_vec();
                let next = padded[index].clone();
                self.add_edge(context, next);
            }
        }

        self.total_tokens += tokens.len();
        self.steps += 1;
        self.get_stats()
    }

    /// Генерирует текст, стартуя от seed.
    /// При недоступном контексте перезапускается с начала предложения.
    pub fn generate(&self, seed: &str, max_tokens: usize, temperature: f32) -> String {
        let seed_tokens = tokenize(seed);

        if self.vocab.is_empty() {
            return join_tokens(&seed_tokens).trim().to_string();
        }

        let limit = max_tokens.clamp(1, 256);
        let mut recent: Vec<String> = seed_tokens
            .into_iter()
            .rev()
            .take(self.context_size)
            .collect::<Vec<_>>()
            .into_iter()
            .rev()
            .collect();

        while recent.len() < self.context_size {
            recent.insert(0, BOS.to_string());
        }

        let mut produced: Vec<String> = Vec::new();
        let mut restarted = false;

        while produced.len() < limit {
            match self.attend(&recent, temperature) {
                Some(token) => {
                    let is_end = is_sentence_end(&token);
                    produced.push(token.clone());
                    recent.push(token);
                    if recent.len() > self.context_size {
                        recent.remove(0);
                    }
                    if is_end {
                        break;
                    }
                }
                None => {
                    if !restarted {
                        produced.clear();
                        recent = vec![BOS.to_string(); self.context_size];
                        restarted = true;
                        continue;
                    }
                    break;
                }
            }
        }

        join_tokens(&produced).trim().to_string()
    }

    pub fn get_stats(&self) -> ModelStats {
        let synapses = self.contexts.values().map(|next| next.len()).sum();

        ModelStats {
            neurons: self.vocab.len(),
            synapses,
            tokens: self.total_tokens,
            contexts: self.contexts.len(),
            steps: self.steps,
        }
    }

    /// Экспорт весов в JSON (для IndexedDB и .json-файлов).
    pub fn export_weights(&self) -> String {
        let mut edges: Vec<EdgePayload> = Vec::new();

        for (key, next_map) in &self.contexts {
            let context = split_key(key);
            for (next, weight) in next_map {
                edges.push(EdgePayload {
                    context: context.clone(),
                    next: next.clone(),
                    weight: *weight,
                });
            }
        }

        serde_json::to_string(&ModelPayload {
            format: "ngram-selflearning".to_string(),
            version: 1,
            context_size: self.context_size,
            vocab: self.vocab.clone(),
            edges,
            total_tokens: self.total_tokens,
            steps: self.steps,
        })
        .unwrap_or_else(|_| "{}".to_string())
    }

    /// Импорт весов из JSON.
    pub fn import_weights(&mut self, json: &str) -> Result<ModelStats, String> {
        let payload: ModelPayload =
            serde_json::from_str(json).map_err(|error| format!("JSON: {error}"))?;

        self.contexts.clear();
        self.context_index.clear();
        self.vocab.clear();

        for (token, weight) in payload.vocab {
            if weight > 0.0 && weight.is_finite() {
                self.vocab.insert(token, weight);
            }
        }

        for edge in payload.edges {
            if edge.context.len() != self.context_size {
                continue;
            }
            if !edge.weight.is_finite() || edge.weight <= 0.0 {
                continue;
            }
            self.add_weighted_edge(edge.context, edge.next, edge.weight);
        }

        self.total_tokens = payload.total_tokens;
        self.steps = payload.steps;

        Ok(self.get_stats())
    }

    /// Сбрасывает генератор случайных чисел.
    pub fn set_seed(&self, seed: u64) {
        self.rng.set(if seed == 0 { 0x9E3779B97F4A7C15 } else { seed });
    }

    fn add_edge(&mut self, context: Vec<String>, next: String) {
        self.add_weighted_edge(context, next, 1.0);
    }

    fn add_weighted_edge(&mut self, context: Vec<String>, next: String, weight: f32) {
        let key = context_key(&context);
        let last_token = context.last().cloned().unwrap_or_default();

        let next_map = self.contexts.entry(key.clone()).or_default();
        *next_map.entry(next).or_insert(0.0) += weight;

        self.context_index
            .entry(last_token)
            .or_default()
            .insert(key);
    }

    /// Внимание: выбираем контекст по суффиксному совпадению с последними токенами.
    fn attend(&self, recent: &[String], temperature: f32) -> Option<String> {
        let last_token = recent.last()?;
        let candidate_keys = self.context_index.get(last_token)?;

        // Нет контекста — возвращаем None, generate перезапустится
        // с начала предложения вместо случайного токена из словаря.
        if candidate_keys.is_empty() {
            return None;
        }

        let mut scored: Vec<(String, f32)> = Vec::new();

        for key in candidate_keys {
            let similarity = self.attention_score(&split_key(key), recent);
            if similarity > 0.0 {
                scored.push((key.clone(), similarity));
            }
        }

        if scored.is_empty() {
            return None;
        }

        // Точное совпадение всего контекста — детерминированный выбор.
        let max_score: f32 = ATTENTION_WEIGHTS.iter().sum();
        let exact = scored.iter().find(|(_, score)| *score >= max_score - 0.000001);

        let chosen = match exact {
            Some((key, _)) => key.clone(),
            None => {
                let weights: Vec<f32> =
                    scored.iter().map(|(_, score)| (4.0 * score).exp()).collect();
                let total: f32 = weights.iter().sum();

                let mut cursor = self.random_f32() * total;
                let mut selected = match scored.last() {
                    Some((key, _)) => key.clone(),
                    None => return None,
                };

                for (index, weight) in weights.iter().enumerate() {
                    cursor -= *weight;
                    if cursor <= 0.0 {
                        selected = scored[index].0.clone();
                        break;
                    }
                }

                selected
            }
        };

        let next_map = self.contexts.get(&chosen)?;
        if next_map.is_empty() {
            return None;
        }

        sample_from(next_map, temperature, &self.rng)
    }

    fn attention_score(&self, context: &[String], recent: &[String]) -> f32 {
        let mut score = 0.0;

        for offset in 0..self.context_size {
            let from_end = self.context_size - 1 - offset;

            match (context.get(from_end), recent.get(from_end)) {
                (Some(a), Some(b)) if a == b => score += ATTENTION_WEIGHTS[offset],
                _ => break,
            }
        }

        score
    }

    fn random_f32(&self) -> f32 {
        random_f32(&self.rng)
    }
}

impl Default for SelfLearningNet {
    fn default() -> Self {
        Self::new()
    }
}

fn context_key(context: &[String]) -> String {
    context.join("\u{1}")
}

fn split_key(key: &str) -> Vec<String> {
    if key.is_empty() {
        return Vec::new();
    }
    key.split('\u{1}').map(|part| part.to_string()).collect()
}

fn join_tokens(tokens: &[String]) -> String {
    let mut output = String::new();
    let mut previous = String::new();

    for token in tokens {
        if token.as_str() == "\n" {
            while output.ends_with(' ') {
                output.pop();
            }
            output.push('\n');
            previous = "\n".to_string();
            continue;
        }

        let no_space_before = matches!(
            token.as_str(),
            "," | "." | "!" | "?" | ";" | ":" | "%" | ")" | "]" | "}" | "…" | "·" | "»" | "”"
        );
        let no_space_after = matches!(
            previous.as_str(),
            "(" | "[" | "{" | "«" | "“"
        );

        if output.is_empty()
            || previous.as_str() == "\n"
            || no_space_after
            || no_space_before
        {
            output.push_str(token);
        } else {
            output.push(' ');
            output.push_str(token);
        }

        previous = token.clone();
    }

    output
}

fn segment_tokens(tokens: &[String]) -> Vec<Vec<String>> {
    let mut segments: Vec<Vec<String>> = Vec::new();
    let mut current: Vec<String> = Vec::new();

    for token in tokens {
        current.push(token.clone());

        if token.as_str() == "\n" || is_sentence_end(token) {
            if current.iter().any(|part| part.as_str() != "\n") {
                segments.push(std::mem::take(&mut current));
            } else {
                current.clear();
            }
        }
    }

    if current.iter().any(|part| part.as_str() != "\n") {
        segments.push(current);
    }

    segments
}

fn is_sentence_end(token: &str) -> bool {
    token.ends_with('.') || token.ends_with('!') || token.ends_with('?') || token.ends_with('…')
}

fn sample_from(
    distribution: &HashMap<String, f32>,
    temperature: f32,
    rng: &Cell<u64>,
) -> Option<String> {
    if distribution.is_empty() {
        return None;
    }

    let temperature = temperature.clamp(0.05, 3.0);
    let mut entries: Vec<(String, f32)> = Vec::new();
    let mut total = 0.0_f32;

    for (token, weight) in distribution {
        let powered = weight.powf(1.0 / temperature);
        if !powered.is_finite() || powered <= 0.0 {
            continue;
        }
        entries.push((token.clone(), powered));
        total += powered;
    }

    if entries.is_empty() || total <= 0.0 {
        return None;
    }

    let mut cursor = random_f32(rng) * total;

    for (token, weight) in &entries {
        cursor -= *weight;
        if cursor <= 0.0 {
            return Some(token.clone());
        }
    }

    entries.last().map(|(token, _)| token.clone())
}

fn random_f32(rng: &Cell<u64>) -> f32 {
    let mut x = rng.get();

    x ^= x << 13;
    x ^= x >> 7;
    x ^= x << 17;

    if x == 0 {
        x = 0x9E3779B97F4A7C15;
    }

    rng.set(x);
    ((x >> 32) as u32) as f32 / (u32::MAX as f32)
}
