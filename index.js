import makeWASocket, { useMultiFileAuthState, DisconnectReason } from "@whiskeysockets/baileys"
import P from "pino"
import fs from "fs"
import qrcode from "qrcode-terminal"   // 👈 Necesitamos este paquete

// 📂 Cargar datos de usuarios
let usuarios = {}
if (fs.existsSync("./usuarios.json")) {
    try {
        usuarios = JSON.parse(fs.readFileSync("./usuarios.json"))
    } catch {
        usuarios = {}
    }
}

async function connectBot() {
    const { state, saveCreds } = await useMultiFileAuthState("./sesion")
    const sock = makeWASocket({
        logger: P({ level: "silent" }),
        auth: state
    })

    sock.ev.on("creds.update", saveCreds)

    sock.ev.on("connection.update", ({ connection, lastDisconnect, qr }) => {
        if (qr) {
            // 📱 Mostrar QR en terminal
            qrcode.generate(qr, { small: true })
        }
        if (connection === "close") {
            if (lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut) {
                connectBot()
            }
        } else if (connection === "open") {
            console.log("✅ Bot conectado a WhatsApp")
        }
    })

    sock.ev.on("messages.upsert", async ({ messages }) => {
        const m = messages[0]
        if (!m.message || m.key.fromMe) return
        const sender = m.key.remoteJid
        const text = m.message.conversation || m.message.extendedTextMessage?.text

        // Auto registro de usuarios
        if (!usuarios[sender]) {
            usuarios[sender] = {
                nombre: m.pushName,
                fazcoins: 1000,
                rango: "Guardia Nocturno",
                animatronico: null
            }
            fs.writeFileSync("./usuarios.json", JSON.stringify(usuarios, null, 2))
        }

        // ⚙️ Comandos básicos
        if (text?.startsWith("/perfil")) {
            const user = usuarios[sender]
            await sock.sendMessage(sender, {
                text: `👤 Perfil de ${user.nombre}\n\n💰 Faz-Coins: ${user.fazcoins}\n🏆 Rango: ${user.rango}\n🤖 Animatrónico: ${user.animatronico || "Ninguno"}`
            })
        }

        if (text?.startsWith("/trabajo")) {
            const user = usuarios[sender]
            const reward = Math.floor(Math.random() * 100) + 50
            user.fazcoins += reward
            fs.writeFileSync("./usuarios.json", JSON.stringify(usuarios, null, 2))
            await sock.sendMessage(sender, {
                text: `🕹️ Has trabajado como guardia nocturno y ganaste ${reward} Faz-Coins!\n💰 Total: ${user.fazcoins}`
            })
        }

        if (text?.startsWith("/gacha")) {
            const user = usuarios[sender]
            if (user.fazcoins < 250) {
                return sock.sendMessage(sender, { text: "❌ No tienes Faz-Coins suficientes (250)" })
            }
            user.fazcoins -= 250
            const piezas = ["Cabeza FNaF1", "Torso Toy", "Brazos Funtime", "Piernas Rockstar", "Accesorio Glamrock"]
            const premio = piezas[Math.floor(Math.random() * piezas.length)]
            user.animatronico = premio
            fs.writeFileSync("./usuarios.json", JSON.stringify(usuarios, null, 2))
            await sock.sendMessage(sender, {
                text: `🎁 Abriste un gacha y obtuviste: *${premio}*\n💰 Faz-Coins restantes: ${user.fazcoins}`
            })
        }
    })
}

connectBot()

