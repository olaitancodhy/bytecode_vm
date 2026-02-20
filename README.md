# Mini JavaScript → Bytecode Compiler & VM (CommonJS)

This project implements a small **JavaScript → custom bytecode compiler** and a **stack-based virtual machine** in pure Node.js (CommonJS).

- Input: a `.js` file written in a restricted JS subset
- Output: a custom bytecode program (JSON-like object)
- Execution: a VM that interprets the bytecode and returns the final numeric result

No parser generators, no runtime libraries, no external dependencies are used.

---

## Supported Language Subset

The compiler supports a minimal, well-defined subset of JavaScript:

### Values

- Only **32-bit signed integers** (JS numbers masked as i32)

### Expressions

- Arithmetic: `+ - * / %`
- Comparisons: `== != < > <= >=`
- Unary: `!` (logical not), unary `-` (negation)
- Parentheses: `( ... )`

### Variables

- `let` and `const` declarations
- Block scoping
- Shadowing between nested blocks
- (Optional) `const` immutability can be enforced in codegen

### Control Flow

- `if` / `else`
- `while` loops
- `return`
- Block statements: `{ ... }`

### Functions

- `function name(param1, param2, ...) { ... }`
- Parameters and return values
- Recursive calls
- Nested calls with arbitrary expressions as arguments

### Top-level

- Top-level statements (function declarations, variable declarations, expression statements)
- The final top-level **expression**’s value becomes the **program result**

**Not** supported (on purpose):

- Strings, arrays, objects, classes
- `for`, `switch`, `try/catch`, arrow functions, etc.
- Floats or any non-integer types
- Any ES features beyond what’s listed above

---


### How to test

- `node cli.js tests/fact.js`
- `node cli.js tests/gcd.js`
- `node cli.js tests/ack.js`

## Project Layout

```text
.
├─ cli.js                 # CLI entry: node cli.js input.js
├─ compiler.js            # Glue: parse() + generateProgram() = bytecode
├─ vm.js                  # Stack-based bytecode VM
├─ compiler/
│  ├─ lexer.js            # Hand-written lexer → token stream
│  ├─ parser.js           # Recursive descent parser → AST
│  ├─ ast.js              # AST node constructors / helpers
│  └─ codegen.js          # AST → bytecodeObject
└─ tests/
   ├─ fact.js             # Factorial
   ├─ gcd.js              # Euclidean GCD
   └─ ack.js              # Ackermann function
