const { Router } = require("express");
const router = Router();
const mercadopago = require('mercadopago');

const crypto = require('crypto');

router.post("/webhook", async (req, res) => {
    const signature = req.headers['x-signature'];
    const { id } = req.query;

    // Extract the ts and hash from the signature
    const parts = signature.split(',');
    const ts = parts.find(part => part.startsWith('ts=')).split('=')[1];
    const hash = parts.find(part => part.startsWith('v1=')).split('=')[1];

    // Recreate the signature
    const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
    const manifest = `id:${id};request-ts:${ts};`;
    const hmac = crypto.createHmac('sha256', secret);
    hmac.update(manifest);
    const expectedSignature = hmac.digest('hex');

    // Compare the signatures
    if (hash !== expectedSignature) {
        return res.status(401).send("Invalid signature.");
    }

    try {
        const payment = await mercadopago.payment.findById(id);

        if (payment.body.status === 'approved') {
            const userId = payment.body.external_reference;
            const amount = payment.body.transaction_amount;

            if (userId) {
                const userBalances = req.app.get('userBalances'); // Access enmap from express app
                const currentBalance = userBalances.get(userId) || 0;
                userBalances.set(userId, currentBalance + amount);

                console.log(`User ${userId} received ${amount} credits.`);
                // Optionally, notify the user via Discord DM
                const client = req.app.get('discordClient');
                const user = await client.users.fetch(userId);
                if (user) {
                    await user.send(`Seu pagamento de R$${amount.toFixed(2)} foi aprovado! Seu novo saldo é R$${(currentBalance + amount).toFixed(2)}.`);
                }
            }
        }
    } catch (error) {
        console.error('Error handling payment notification:', error);
        return res.status(500).send("Error processing payment.");
    }

    res.status(200).send("OK");
});

module.exports = router;
