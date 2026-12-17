use crate::Error;

// A GO line is a separator only outside strings, bracketed identifiers and comments.
pub(crate) fn split(script: &str) -> Result<Vec<(&str, usize)>, Error> {
    let mut batches = Vec::new();
    let (mut quote, mut depth) = (None, 0usize);
    let (mut start, mut offset, mut position) = (0, 0, 0);
    for (number, line) in script.split_inclusive('\n').enumerate() {
        let end = position + line.len();
        if quote.is_none() && depth == 0 {
            let code = line.split_once("--").map_or(line, |(code, _)| code);
            let mut words = code.split_whitespace();
            if words
                .next()
                .is_some_and(|word| word.eq_ignore_ascii_case("go"))
            {
                let count = match (words.next(), words.next()) {
                    (None, None) => Some(1),
                    (Some(count), None) => count.parse::<usize>().ok(),
                    _ => None,
                };
                if let Some(count) = count {
                    if count == 0 || count > 100 - batches.len() {
                        return Err(Error::Invalid);
                    }
                    let batch = &script[start..position];
                    if !batch.trim().is_empty() {
                        batches.extend(std::iter::repeat_n((batch, offset), count));
                    }
                    start = end;
                    offset = number + 1;
                    position = end;
                    continue;
                }
            }
        }
        let mut bytes = line.bytes().peekable();
        while let Some(byte) = bytes.next() {
            let next = bytes.peek().copied();
            match (quote, byte, next) {
                (Some(delimiter), byte, _) if byte == delimiter => {
                    if next == quote {
                        bytes.next();
                    } else {
                        quote = None;
                    }
                }
                (Some(_), _, _) => {}
                (None, b'/', Some(b'*')) => {
                    depth += 1;
                    bytes.next();
                }
                (None, b'*', Some(b'/')) if depth > 0 => {
                    depth -= 1;
                    bytes.next();
                }
                (None, _, _) if depth > 0 => {}
                (None, b'-', Some(b'-')) => break,
                (None, b'\'' | b'"', _) => quote = Some(byte),
                (None, b'[', _) => quote = Some(b']'),
                _ => {}
            }
        }
        position = end;
    }
    let tail = &script[start..];
    if !tail.trim().is_empty() {
        if batches.len() == 100 {
            return Err(Error::Invalid);
        }
        batches.push((tail, offset));
    }
    Ok(batches)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn splits_only_standalone_go_and_keeps_offsets() {
        let sql = "SELECT 'x\nGO\n';\n/* a /* x */\nGO\n*/\nGO 2 -- repeat\nSELECT 2";
        let batches = split(sql).unwrap();
        assert_eq!(batches.len(), 3);
        assert_eq!(batches[0], batches[1]);
        assert_eq!(batches[2], ("SELECT 2", 7));
        assert!(split("SELECT 1\nGO 101").is_err());
    }
}