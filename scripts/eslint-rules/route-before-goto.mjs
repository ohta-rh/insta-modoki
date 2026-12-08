// insta/route-before-goto (ADR-0086): in a spec, `page.route(...)` goes in before `page.goto(...)`.
// A route added right before an action can miss the request that action sends (#140), so a
// failure is armed with a flag from a route registered first (e2e/support/fail-next.ts).

const DISABLE = /^\s*eslint-disable(?:-next-line|-line)?\b([^]*)$/;
const RULE_NAME = 'insta/route-before-goto';

/** The identifier `x` of a call `x.<method>(...)`, else null. */
function receiverOf(node, method) {
  const callee = node.callee;
  if (
    callee.type === 'MemberExpression' &&
    !callee.computed &&
    callee.object.type === 'Identifier' &&
    callee.property.type === 'Identifier' &&
    callee.property.name === method
  ) {
    return callee.object.name;
  }
  return null;
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      routeAfterGoto:
        'page.route after page.goto can miss the next request: register the route before page.goto and arm it with a flag (e2e/support/fail-next.ts). To keep it, add `// eslint-disable-next-line insta/route-before-goto -- <reason>`.',
      needReason:
        'The eslint-disable for insta/route-before-goto needs a reason: `-- <why this route cannot go in before page.goto>`.',
    },
  },
  create(context) {
    /** function node -> names of the receivers whose goto was seen in it (source order). */
    const seen = new Map();
    const functions = [];
    const enter = (node) => functions.push(node);
    const leave = () => functions.pop();
    const gotoSeenFor = (name) => functions.some((fn) => seen.get(fn)?.has(name));

    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          const m = DISABLE.exec(comment.value);
          if (!m || !m[1].includes(RULE_NAME)) continue;
          const reason = /\s--\s+\S/.test(m[1]);
          if (!reason) context.report({ loc: comment.loc, messageId: 'needReason' });
        }
      },
      FunctionDeclaration: enter,
      'FunctionDeclaration:exit': leave,
      FunctionExpression: enter,
      'FunctionExpression:exit': leave,
      ArrowFunctionExpression: enter,
      'ArrowFunctionExpression:exit': leave,
      CallExpression(node) {
        const fn = functions[functions.length - 1];
        const gotoOn = receiverOf(node, 'goto');
        if (gotoOn !== null && fn) {
          if (!seen.has(fn)) seen.set(fn, new Set());
          seen.get(fn).add(gotoOn);
          return;
        }
        const routeOn = receiverOf(node, 'route');
        if (routeOn !== null && gotoSeenFor(routeOn)) {
          context.report({ node, messageId: 'routeAfterGoto' });
        }
      },
    };
  },
};
