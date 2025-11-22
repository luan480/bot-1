/* ========================================================================
   ARQUIVO: deploy-commands.js (VERSÃO FINAL)
   DESCRIÇÃO: Registra os comandos (/) ignorando os arquivos de sistema.
   ======================================================================== */

require('dotenv').config();
const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');

// Verifica variáveis de ambiente
const token = process.env.TOKEN;
const clientId = process.env.CLIENTID;

if (!token || !clientId) {
    console.error('❌ ERRO CRÍTICO: "TOKEN" ou "CLIENTID" não encontrados no arquivo .env ou Secrets!');
    process.exit(1);
}

const commands = [];
const commandsPath = path.join(__dirname, 'commands');

// --- LISTA DE ARQUIVOS PARA IGNORAR (IMPORTANTE) ---
// Aqui colocamos tudo que NÃO é comando de barra (/), para não dar erro.
const systemFiles = [
    'economyTextHandler.js', // O seu novo sistema de %
    'promotionHandler.js', 
    'embedSystem.js', 
    'statusHandler.js', 
    'rankingHandler.js',
    'historicoHandler.js',
    'autoResponseHandler.js',
    'buttons.js',
    'buttonRouter.js',
    'ticketOpenHandler.js',
    'ticketCloseHandler.js'
];

// Função recursiva para ler pastas
function readCommands(dir) {
    const files = fs.readdirSync(dir);

    for (const file of files) {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);

        if (stat.isDirectory()) {
            readCommands(filePath); // Entra na subpasta
        } else if (file.endsWith('.js')) {
            // Se o arquivo estiver na lista de ignorados, pula
            if (systemFiles.includes(file) || file.endsWith('Handler.js') || file.endsWith('Router.js')) {
                continue;
            }

            try {
                const command = require(filePath);
                // Verifica se é um comando válido (tem data e execute)
                if (command.data && command.data.toJSON && command.execute) {
                    commands.push(command.data.toJSON());
                    console.log(`[CARREGAR] ${command.data.name} ✅`);
                }
            } catch (err) {
                // Arquivos que não são comandos podem ser ignorados silenciosamente
            }
        }
    }
}

console.log('📂 Lendo arquivos de comando...');
readCommands(commandsPath);

const rest = new REST({ version: '10' }).setToken(token);

(async () => {
    try {
        console.log(`🚀 Iniciando atualização de ${commands.length} comandos globais.`);

        // Atualiza GLOBALMENTE
        const data = await rest.put(
            Routes.applicationCommands(clientId),
            { body: commands },
        );

        console.log(`✅ SUCESSO! ${data.length} comandos foram registrados.`);
        console.log('⏳ Pode levar alguns minutos para atualizar no Discord.');
        
    } catch (error) {
        console.error('❌ ERRO no deploy:', error);
    }
})();