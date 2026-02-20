function createLexer(source) {
  let pos = 0;
  let line = 1;
  let col = 0;
  let current = nextToken();

  function isEOF() {
    return pos >= source.length;
  }

  function peekChar() {
    return source[pos];
  }

  function advanceChar() {
    const ch = source[pos++];
    if (ch === '\n') {
      line++;
      col = 0;
    } else {
      col++;
    }
    return ch;
  }

  function skipWhitespace() {
    while (!isEOF()) {
      const ch = peekChar();
      if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
        advanceChar();
      } else {
        break;
      }
    }
  }

  function readNumber(startChar) {
    let text = startChar;
    while (!isEOF() && /[0-9]/.test(peekChar())) {
      text += advanceChar();
    }
    return {
      type: 'NUMBER',
      value: parseInt(text, 10),
      line,
      col
    };
  }

  function readIdentifier(startChar) {
    let text = startChar;
    while (!isEOF() && /[a-zA-Z0-9_]/.test(peekChar())) {
      text += advanceChar();
    }

    const keywords = {
      function: 'FUNCTION',
      let: 'LET',
      const: 'CONST',
      if: 'IF',
      else: 'ELSE',
      while: 'WHILE',
      return: 'RETURN'
    };

    if (keywords[text]) {
      return { type: keywords[text], value: text, line, col };
    }
    return { type: 'IDENT', value: text, line, col };
  }

  function readOperatorOrPunct(ch) {
    const ch2 = isEOF() ? '' : peekChar();

    // two-char ops
    const pair = ch + ch2;
    if (pair === '==' || pair === '!=' || pair === '<=' || pair === '>=') {
      advanceChar();
      return { type: 'OP', value: pair, line, col };
    }

    // single char
    if ('+-*/%<>=!'.includes(ch)) {
      return { type: 'OP', value: ch, line, col };
    }

    const punctTypes = {
      '(': 'LPAREN',
      ')': 'RPAREN',
      '{': 'LBRACE',
      '}': 'RBRACE',
      ';': 'SEMICOLON',
      ',': 'COMMA'
    };

    if (punctTypes[ch]) {
      return { type: punctTypes[ch], value: ch, line, col };
    }

    throw new Error('Unexpected character: ' + ch);
  }

  function nextToken() {
    skipWhitespace();
    if (isEOF()) {
      return { type: 'EOF', value: null, line, col };
    }

    const ch = advanceChar();

    if (/[0-9]/.test(ch)) {
      return readNumber(ch);
    }

    if (/[a-zA-Z_]/.test(ch)) {
      return readIdentifier(ch);
    }

    return readOperatorOrPunct(ch);
  }

  function peek() {
    return current;
  }

  function advance() {
    const tok = current;
    current = nextToken();
    return tok;
  }

  return { peek, advance };
}

module.exports = { createLexer };
