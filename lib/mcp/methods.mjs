import { localHelp } from '../wiki/wiki-discovery.mjs'

// Public kit files only. Neither operation opens the project or a credential.
export function registerMethods(mcp, z, result, method) {
  mcp.registerTool('adl_skills', {
    description: 'Consulte o método recomendado para este canal antes de trabalhar. Uma pergunta opcional busca métodos relacionados.',
    inputSchema: { question: z.string().max(300).optional() },
  }, result(({ question }) => {
    const { recommended } = localHelp(question || method)
    return { channelSkill: method, recommended, next: 'adl_read_skill' }
  }))
  mcp.registerTool('adl_read_skill', {
    description: 'Leia o protocolo comum e o método escolhido no kit. O acesso continua limitado às ferramentas desta sessão.',
    inputSchema: { skill: z.string() },
  }, result(({ skill }) => localHelp('', skill)))
}
