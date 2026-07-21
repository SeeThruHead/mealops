const DIRECTIVE = /eslint-|oxlint-|<reference|@vitest-environment|@jsxImportSource/

const plugin = {
  meta: { name: "mealops" },
  rules: {
    "no-comments": {
      meta: {
        type: "problem",
        messages: { forbidden: "Comments are forbidden in this codebase; the types carry the meaning." }
      },
      create(context: {
        sourceCode: { getAllComments(): Array<{ type: string; value: string; loc: unknown }> }
        report(descriptor: { loc: unknown; messageId: string }): void
      }) {
        return {
          Program() {
            const offenders = context.sourceCode
              .getAllComments()
              .filter((c) => c.type !== "Shebang" && !c.value.startsWith("!/"))
              .filter((c) => !DIRECTIVE.test(c.value))
            offenders.map((c) => context.report({ loc: c.loc, messageId: "forbidden" }))
          }
        }
      }
    },
    "no-loops": {
      meta: {
        type: "problem",
        messages: {
          forbidden:
            "Loops are forbidden in this codebase; use map/filter/reduce/flatMap or recursion."
        }
      },
      create(context: { report(descriptor: { node: unknown; messageId: string }): void }) {
        const report = (node: unknown) => context.report({ node, messageId: "forbidden" })
        return {
          ForStatement: report,
          ForOfStatement: report,
          ForInStatement: report,
          WhileStatement: report,
          DoWhileStatement: report
        }
      }
    },
    "no-nested-if": {
      meta: {
        type: "problem",
        messages: {
          forbidden:
            "Nested if statements are forbidden; flatten with early return, a ternary, or a tagged union."
        }
      },
      create(context: { report(descriptor: { node: unknown; messageId: string }): void }) {
        return {
          "IfStatement IfStatement": (node: { parent?: { type: string; alternate?: unknown } }) => {
            const parent = node.parent
            const isElseIf = parent?.type === "IfStatement" && parent.alternate === node
            return isElseIf ? undefined : context.report({ node, messageId: "forbidden" })
          }
        }
      }
    }
  }
}

export default plugin
