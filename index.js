/* ========================================================================
   ARQUIVO index.js (FINAL - COM SUPORTE A PREFIXO % E CONFIG.JSON)
   ======================================================================== */

const { Client, GatewayIntentBits, Collection, Events, MessageFlags } = require('discord.js');
const fs = require('fs');
const path = require('path');
const config = require('./config.json'); // Carrega as configurações do config.json

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent, // Obrigatório para ler %comandos
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessageReactions // Necessário para escutar remoção/adição de reações
    ],
});

// --- Carregador de Comandos ---
client.commands = new Collection();
const commandsPath = path.join(__dirname, 'commands');

function readCommands(dir) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const filePath = path.join(dir, file);
        if (fs.statSync(filePath).isDirectory()) {
            readCommands(filePath);
        } else if (file.endsWith('.js')) {
            try {
                // Lista de ignorados (Handlers e Routers)
                if (file.endsWith('Handler.js') || file.endsWith('Router.js') || file === 'embedSystem.js' || file === 'buttons.js') {
                    if (file === 'economyTextHandler.js') console.log(`[INFO] Sistema de Economia (%) encontrado.`);
                    continue; 
                }

                const command = require(filePath);
                if (command.data && command.data.toJSON && command.execute) {
                    client.commands.set(command.data.name, command);
                    console.log(`[CMD] Carregado: ${command.data.name}`);
                }
            } catch (err) { console.error(`[AVISO] Erro em ${file}: ${err.message}`); }
        }
    }
}
readCommands(commandsPath);

// --- Bot Pronto ---
client.once(Events.ClientReady, async c => {
    console.log(`🤖 ${c.user.tag} está online!`);
    
    // Carrega todos os sistemas
    try { require('./commands/promocao/promotionHandler.js')(client); } catch(e){}
    try { require('./commands/adm/autoResponseHandler.js')(client); } catch(e){}
    
    // [NOVO] Carrega o sistema de auditoria por remoção de reação (Estorno)
    try { 
        require('./commands/promocao/reactionAuditHandler.js')(client); 
        console.log("✅ Sistema de Auditoria de Reações (Estornos) ativado.");
    } catch(e) { console.error("❌ Falha ao carregar ReactionAuditHandler:", e); }
    
    // Carrega o manipulador de comandos de texto (%)
    try { 
        require('./commands/economy/economyTextHandler.js')(client); 
        console.log("✅ Sistema de Economia via Texto (%) ativado.");
    } catch(e) { console.error("❌ Falha ao carregar Economia %:", e); }
});

// --- Interações (Slash Commands e Botões) ---
client.on(Events.InteractionCreate, async interaction => {
    if (interaction.isCommand()) {
        const command = client.commands.get(interaction.commandName);
        if (!command) return;
        try { await command.execute(interaction); } 
        catch (err) { 
            console.error(err);
            const msg = { content: '❌ Erro.', flags: MessageFlags.Ephemeral };
            if(interaction.replied) await interaction.followUp(msg); else await interaction.reply(msg);
        }
    }
    else if (interaction.isButton() || interaction.isModalSubmit() || interaction.isAnySelectMenu()) {
        const id = interaction.customId;
        try {
            if (id.startsWith('ticket_')) await require('./commands/ticket/buttonRouter.js')(interaction, client);
            else if (id.startsWith('stt_')) await require('./commands/promocao/statusHandler.js')(interaction, client);
            else if (id.startsWith('rank_')) await require('./commands/promocao/rankingHandler.js')(interaction, client);
            else if (id.startsWith('hist_')) await require('./commands/promocao/historicoHandler.js')(interaction, client);
            else if (id.startsWith('emb_') || id.startsWith('mdl_')) await require('./commands/adm/embedSystem.js')(interaction, client);
            else if (interaction.isButton()) await require('./commands/liga/buttons')(client, interaction);
        } catch (err) { console.error(err); }
    }
});

// Realiza o login utilizando o token do config.json
client.login(config.token);