//! Быстрое разбиение текста на токены: слова, знаки препинания,
//! переносы строк и эмодзи.
//!
//! Регистр, авторская пунктуация, сленг и дефисы сохраняются
//! без нормализации.

/// Токенизирует текст.
///
/// # Examples
/// ```
/// let tokens = liquid_ngram::tokenize("Привет, мир! 👋");
/// assert!(tokens.contains(&"Привет".to_string()));
/// assert!(tokens.contains(&",".to_string()));
/// assert!(tokens.contains(&"👋".to_string()));
/// ```
pub fn tokenize(text: &str) -> Vec<String> {
    let mut tokens: Vec<String> = Vec::new();
    let mut word = String::new();
    let mut chars = text.chars().peekable();

    while let Some(ch) = chars.next() {
        if ch == '\n' {
            flush_word(&mut word, &mut tokens);
            tokens.push("\n".to_string());
            continue;
        }

        if is_word_char(ch) {
            word.push(ch);
            continue;
        }

        flush_word(&mut word, &mut tokens);

        if ch.is_whitespace() {
            continue;
        }

        if is_emoji_start(ch) {
            let mut emoji = String::from(ch);

            while let Some(&next) = chars.peek() {
                if !is_emoji_continue(next) {
                    break;
                }
                emoji.push(next);
                chars.next();
            }

            tokens.push(emoji);
            continue;
        }

        tokens.push(ch.to_string());
    }

    flush_word(&mut word, &mut tokens);
    tokens
}

fn flush_word(word: &mut String, tokens: &mut Vec<String>) {
    if !word.is_empty() {
        tokens.push(std::mem::take(word));
    }
}

fn is_word_char(ch: char) -> bool {
    ch.is_alphanumeric() || matches!(ch, '\'' | '’' | '-' | '_')
}

fn is_emoji_start(ch: char) -> bool {
    let code = ch as u32;
    (0x1F000..=0x1FAFF).contains(&code)
        || (0x2600..=0x27BF).contains(&code)
        || (0x2300..=0x23FF).contains(&code)
        || (0x2B00..=0x2BFF).contains(&code)
        || (0xFE00..=0xFE0F).contains(&code)
        || code == 0x200D
}

fn is_emoji_continue(ch: char) -> bool {
    let code = ch as u32;
    is_emoji_start(ch)
        || (0x1F3FB..=0x1F3FF).contains(&code)
        || code == 0x20E3
        || (0xFE00..=0xFE0F).contains(&code)
        || code == 0x200D
}
