const DIRECTIVE = /@ts-(expect-error|ignore|nocheck)|eslint-|oxlint-|<reference|@vitest-environment|@jsxImportSource/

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
            for (const comment of context.sourceCode.getAllComments()) {
              if (comment.type === "Shebang" || comment.value.startsWith("!/")) continue
              if (DIRECTIVE.test(comment.value)) continue
              context.report({ loc: comment.loc, messageId: "forbidden" })
            }
          }
        }
      }
    }
  }
}

export default plugin
