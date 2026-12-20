//! Точка входа WebAssembly.
//!
//! Экспортирует `SelfLearningNet` в JavaScript через `#[wasm_bindgen]`.
//! Собирается командой:
//!
//! ```bash
//! wasm-pack build rust-core --target web --out-dir ../web/pkg
//! ```

pub mod model;
pub mod tokenizer;

pub use model::{ModelStats, SelfLearningNet};
pub use tokenizer::tokenize;

use serde_wasm_bindgen::to_value;
use wasm_bindgen::prelude::*;

/// Wasm-обёртка над ядром модели.
#[wasm_bindgen]
pub struct WasmNet {
    inner: SelfLearningNet,
}

#[wasm_bindgen]
impl WasmNet {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            inner: SelfLearningNet::new(),
        }
    }

    /// Обучает модель на тексте и возвращает статистику.
    pub fn train(&mut self, text: &str) -> Result<JsValue, JsValue> {
        let stats = self.inner.train(text);
        to_value(&stats).map_err(|error| JsValue::from_str(&error.to_string()))
    }

    /// Генерирует продолжение от seed.
    pub fn generate(&self, seed: &str, max_tokens: usize, temperature: f32) -> String {
        self.inner.generate(seed, max_tokens, temperature)
    }

    /// Статистика: нейроны, синапсы, токены, контексты, шаги.
    pub fn get_stats(&self) -> Result<JsValue, JsValue> {
        to_value(&self.inner.get_stats())
            .map_err(|error| JsValue::from_str(&error.to_string()))
    }

    /// Сериализованные веса в JSON.
    pub fn export_weights(&self) -> String {
        self.inner.export_weights()
    }

    /// Загрузка весов из JSON.
    pub fn import_weights(&mut self, json: &str) -> Result<JsValue, JsValue> {
        let stats = self
            .inner
            .import_weights(json)
            .map_err(|error| JsValue::from_str(&error))?;

        to_value(&stats).map_err(|error| JsValue::from_str(&error.to_string()))
    }

    /// Токенизация (для отладки и визуализации).
    pub fn tokenize(&self, text: &str) -> Result<JsValue, JsValue> {
        to_value(&crate::tokenizer::tokenize(text))
            .map_err(|error| JsValue::from_str(&error.to_string()))
    }

    /// Сбрасывает генератор случайных чисел.
    pub fn set_seed(&self, seed: u64) {
        self.inner.set_seed(seed);
    }
}

/// Версия пакета.
#[wasm_bindgen]
pub fn version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}
