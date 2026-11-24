/**
 * Stack of keyset cursors for client-side pagination in Lead Explorer.
 */
export class CursorStack {
  constructor() {
    this.stack = [];
  }

  push(cursor) {
    this.stack.push(cursor);
  }

  pop() {
    return this.stack.pop();
  }

  clear() {
    this.stack = [];
  }

  peek() {
    return this.stack.length > 0 ? this.stack[this.stack.length - 1] : undefined;
  }

  hasPrev() {
    return this.stack.length > 0;
  }

  depth() {
    return this.stack.length;
  }
}
