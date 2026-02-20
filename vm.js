// ----------------------
// Bytecode format (canonical spec)
// ----------------------
//
// bytecodeObject = {
//   functions: [
//     {
//       name: 'main',          // string name
//       params: [],            // e.g. ['n', 'm']
//       localsCount: 3,        // total locals (including params), numbered [0..localsCount-1]
//       code: [
//         { op: 'PUSH_CONST', arg: 1 },
//         { op: 'STORE_LOCAL', arg: 0 },
//         { op: 'LOAD_LOCAL', arg: 0 },
//         { op: 'RETURN' }
//       ]
//     },
//     {
//       name: 'fact',
//       params: ['n'],
//       localsCount: 2,
//       code: [ /* ... */ ]
//     }
//   ],
//   entry: 0                   // index of entry function (usually 'main')
// };

function run(bytecode) {
  const functions = bytecode.functions;
  const entry = bytecode.entry;

  const stack = [];          // operand stack
  const callStack = [];      // stack of frames: { fnIndex, ip, locals }

  function pushFrame(fnIndex, args) {
    const fn = functions[fnIndex];
    const locals = new Array(fn.localsCount).fill(0);

    // put params into locals[0..params.length-1]
    for (let i = 0; i < fn.params.length; i++) {
      locals[i] = (args[i] | 0);
    }

    callStack.push({
      fnIndex,
      ip: 0,
      locals
    });
  }

  function currentFrame() {
    return callStack[callStack.length - 1];
  }

  // start execution in entry function with no args
  pushFrame(entry, []);

  while (callStack.length > 0) {
    const frame = currentFrame();
    const fn = functions[frame.fnIndex];
    const instr = fn.code[frame.ip++];

    if (!instr) {
      throw new Error('Instruction out of range');
    }

    switch (instr.op) {
      case 'PUSH_CONST':
        stack.push(instr.arg | 0);
        break;

      case 'LOAD_LOCAL':
        stack.push(frame.locals[instr.arg] | 0);
        break;

      case 'STORE_LOCAL': {
        const v = stack.pop() | 0;
        frame.locals[instr.arg] = v;
        // keep value on stack so assignments can be used as expressions
        stack.push(v);
        break;
      }

      case 'POP':
        stack.pop();
        break;

      case 'ADD': {
        const b = stack.pop() | 0;
        const a = stack.pop() | 0;
        stack.push((a + b) | 0);
        break;
      }

      case 'SUB': {
        const b = stack.pop() | 0;
        const a = stack.pop() | 0;
        stack.push((a - b) | 0);
        break;
      }

      case 'MUL': {
        const b = stack.pop() | 0;
        const a = stack.pop() | 0;
        stack.push((a * b) | 0);
        break;
      }

      case 'DIV': {
        const b = stack.pop() | 0;
        const a = stack.pop() | 0;
        // integer division
        stack.push((a / b) | 0);
        break;
      }

      case 'MOD': {
        const b = stack.pop() | 0;
        const a = stack.pop() | 0;
        stack.push((a % b) | 0);
        break;
      }

      case 'EQ': {
        const b = stack.pop() | 0;
        const a = stack.pop() | 0;
        stack.push(a === b ? 1 : 0);
        break;
      }

      case 'NE': {
        const b = stack.pop() | 0;
        const a = stack.pop() | 0;
        stack.push(a !== b ? 1 : 0);
        break;
      }

      case 'LT': {
        const b = stack.pop() | 0;
        const a = stack.pop() | 0;
        stack.push(a < b ? 1 : 0);
        break;
      }

      case 'GT': {
        const b = stack.pop() | 0;
        const a = stack.pop() | 0;
        stack.push(a > b ? 1 : 0);
        break;
      }

      case 'LE': {
        const b = stack.pop() | 0;
        const a = stack.pop() | 0;
        stack.push(a <= b ? 1 : 0);
        break;
      }

      case 'GE': {
        const b = stack.pop() | 0;
        const a = stack.pop() | 0;
        stack.push(a >= b ? 1 : 0);
        break;
      }

      case 'NEG': {
        const a = stack.pop() | 0;
        stack.push((-a) | 0);
        break;
      }

      case 'NOT': {
        const a = stack.pop() | 0;
        stack.push(a === 0 ? 1 : 0);
        break;
      }

      case 'JUMP':
        frame.ip = instr.arg;
        break;

      case 'JUMP_IF_FALSE': {
        const cond = stack.pop() | 0;
        if (cond === 0) {
          frame.ip = instr.arg;
        }
        break;
      }

      case 'CALL': {
        const fnIndex = instr.fnIndex;
        const argCount = instr.argCount;
        const args = new Array(argCount);
        for (let i = argCount - 1; i >= 0; i--) {
          args[i] = stack.pop() | 0;
        }
        pushFrame(fnIndex, args);
        break;
      }

      case 'RETURN': {
        const ret = (stack.pop() | 0);
        callStack.pop();
        if (callStack.length === 0) {
          return ret;
        }
        stack.push(ret);
        break;
      }

      default:
        throw new Error('Unknown opcode: ' + instr.op);
    }
  }

  // should never get here, but just in case
  return 0;
}

module.exports = { run };
