/* ========================================================================
   ARQUIVO: commands/promocao/reactionAuditHandler.js
   DESCRIÇÃO: Estorna vitórias, WarCoins e cargos se um admin remover o ✅ do print.
   ======================================================================== */

const { Events } = require('discord.js');
const path = require('path');
const { safeReadJson, safeWriteJson } = require('../liga/utils/helpers.js');

const carreirasPath = path.join(__dirname, 'carreiras.json');
const progressaoPath = path.join(__dirname, 'progressao.json');
const economyPath = path.join(__dirname, '../economy/economy.json'); 

module.exports = (client) => {
    // Usamos MessageReactionRemove para pegar quando alguém tira uma reação
    client.on(Events.MessageReactionRemove, async (reaction, user) => {
        // Se quem tirou a reação for bot, ignora
        if (user.bot) return;

        // Se a reação removida NÃO for o ✅, ignora
        if (reaction.emoji.name !== '✅') return;

        try {
            // Se a mensagem estiver parcialmente carregada, busca ela completa
            if (reaction.partial) await reaction.fetch();
            if (reaction.message.partial) await reaction.message.fetch();

            const message = reaction.message;
            const carreirasConfig = safeReadJson(carreirasPath);

            // Verifica se a mensagem está no canal correto de prints
            if (message.channel.id !== carreirasConfig.canalDePrints) return;

            // Verifica se quem enviou o print foi um bot (o print original deve ser de um player)
            if (message.author.bot) return;

            const targetUserId = message.author.id;
            const guild = message.guild;
            if (!guild) return;

            // Verifica se o usuário que removeu a reação tem cargo de Admin/Mod
            const memberWhoRemoved = await guild.members.fetch(user.id).catch(() => null);
            if (!memberWhoRemoved || !memberWhoRemoved.permissions.has('Administrator')) {
                return; // Apenas administradores podem invalidar tirando o check
            }

            const progressao = safeReadJson(progressaoPath);
            const economy = safeReadJson(economyPath);

            // Se o usuário não tem registro no progresso, não há o que estornar
            if (!progressao[targetUserId]) return;

            const userData = progressao[targetUserId];
            const faccaoId = userData.factionId;
            const faccao = carreirasConfig.faccoes[faccaoId];

            if (!faccao) return;

            // --- 1. ESTORNO DE VITÓRIAS E RECOMPENSAS ---
            // Remove 1 vitória (garantindo que não fique abaixo de 0)
            userData.totalWins = Math.max(0, userData.totalWins - 1);

            // Desconta os 50 WarCoins da vitória
            const premioVitoria = 50;
            economy[targetUserId] = Math.max(0, (economy[targetUserId] || 0) - premioVitoria);

            // --- 2. RECALCULAR PATENTE (Downgrade se necessário) ---
            let novoRankObj = null;
            // Acha o maior cargo compatível com o novo total de vitórias
            for (let i = faccao.caminho.length - 1; i >= 0; i--) {
                if (userData.totalWins >= faccao.caminho[i].custo) {
                    novoRankObj = faccao.caminho[i];
                    break;
                }
            }

            const rankAntigoId = userData.currentRankId;
            const novoRankId = novoRankObj ? novoRankObj.id : null;

            const targetMember = await guild.members.fetch(targetUserId).catch(() => null);

            // Se mudou de patente (caiu de cargo)
            if (targetMember && rankAntigoId !== novoRankId) {
                userData.currentRankId = novoRankId;

                // Remove o cargo antigo e adiciona o novo (ou o recruta se ficar sem rank)
                const cargosRemover = [rankAntigoId].filter(Boolean);
                const cargosAdicionar = [];

                if (novoRankId) {
                    cargosAdicionar.push(novoRankId);
                } else if (carreirasConfig.cargoRecrutaId) {
                    cargosAdicionar.push(carreirasConfig.cargoRecrutaId);
                }

                await targetMember.roles.add(cargosAdicionar).catch(() => {});
                await targetMember.roles.remove(cargosRemover.filter(id => targetMember.roles.cache.has(id))).catch(() => {});
            }

            // Salva as alterações nos JSONs
            safeWriteJson(progressaoPath, progressao);
            safeWriteJson(economyPath, economy);

            // Avisa no chat ou reage com um emoji de alerta/estorno
            await message.react('❌').catch(() => {});
            const aviso = await message.channel.send(`⚠️ **Print invalidado por ${memberWhoRemoved}**!\nO estorno de **1 vitória**, **50 WarCoins** e ajuste de patente de <@${targetUserId}> foi processado.`);
            setTimeout(() => aviso.delete().catch(() => {}), 7000);

            console.log(`[Auditoria] Vitória de ${message.author.tag} estornada por ${memberWhoRemoved.user.tag}.`);

        } catch (err) {
            console.error("Erro no handler de auditoria de reações:", err);
        }
    });
};