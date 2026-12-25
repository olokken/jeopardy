// Oxlint's no-restricted-properties cannot distinguish import.meta.env from unrelated .env fields.
const source =
  ':matches(MetaProperty[meta.name="import"], Identifier[name="process"], MemberExpression[object.name="globalThis"][property.name="process"])'
const envRead = [
  `MemberExpression[computed=false][property.name="env"] > ${source}.object`,
  `MemberExpression[computed=true][property.value="env"] > ${source}.object`,
  'VariableDeclarator[init.name="process"] > ObjectPattern > Property[key.name="env"]',
  'VariableDeclarator[init.meta.name="import"] > ObjectPattern > Property[key.name="env"]',
  'ImportDeclaration[source.value=/^(node:)?process$/] > ImportSpecifier[imported.name="env"]',
].join(', ')

export default {
  meta: { name: 'local' },
  rules: {
    'no-direct-env': {
      create(context: { report(issue: { node: unknown; message: string }): void }) {
        return {
          [envRead](node: unknown) {
            context.report({
              node,
              message: 'Read validated configuration from src/env/client.ts or src/env/server.ts.',
            })
          },
        }
      },
    },
  },
}
