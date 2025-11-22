/* ========================================================================
   ARQUIVO: commands/adm/autoResponseHandler.js
   DESCRIÇÃO: Ouve o chat e responde se encontrar um gatilho.
   ======================================================================== */

const { Events } = require('discord.js');
const path = require('path');
const { safeReadJson } = require('../liga/utils/helpers.js');

const dbPath = path.join(__dirname, 'auto_respostas.json');

module.exports = (client) => {
    client.on(Events.MessageCreate, async message => {
        // Ignora bots e mensagens vazias
        if (message.author.bot || !message.content) return;

        const conteudo = message.content.toLowerCase();
        const db = safeReadJson(dbPath);

        // Verifica cada gatilho salvo
        for (const [gatilho, respostas] of Object.entries(db)) {
            // Se a mensagem contém o gatilho (ex: "bom dia" em "olá bom dia grupo")
            // Você pode mudar .includes() para === se quiser resposta exata
            if (conteudo.includes(gatilho)) {
                
                let respostaFinal = "";

                // Se for uma lista de respostas, sorteia uma
                if (Array.isArray(respostas)) {
                    const sorteio = Math.floor(Math.random() * respostas.length);
                    respostaFinal = respostas[sorteio];
                } else {
                    respostaFinal = respostas; // Legado (se for string única)
                }

                // Responde mencionando a pessoa? (Opcional, aqui está sem menção pra ser mais limpo)
                try {
                    await message.reply({ content: respostaFinal, allowedMentions: { repliedUser: false } });
                    console.log(`[Auto-Resposta] Gatilho: "${gatilho}" acionado por ${message.author.tag}`);
                    return; // Para de procurar outros gatilhos na mesma mensagem
                } catch (e) {
                    console.error("Erro ao enviar auto-resposta:", e);
                }
            }
        }
    });
};