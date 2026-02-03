const { Router } = require("express");
const router = Router();
const mercadopago = require('mercadopago');

router.post("/webhook", async (req, res) => {
    // Mercado Pago v1 webhooks typically use 'topic' and 'id' in query string
    const { id, topic } = req.query;

    console.log(`Notification received: topic=${topic}, id=${id}`);

    // Check if the topic is 'payment'
    if (topic === 'payment' || req.query.type === 'payment' || req.body.type === 'payment') {
        const paymentId = id || (req.body.data ? req.body.data.id : null);

        if (!paymentId) {
            console.error('No payment ID found in notification');
            return res.status(200).send("OK"); // Still return 200 to acknowledge receipt
        }

        try {
            // For Mercado Pago SDK v1, use .get()
            const payment = await mercadopago.payment.get(paymentId);

            if (payment.body.status === 'approved') {
                const userId = payment.body.external_reference;
                const amount = payment.body.transaction_amount;

                if (userId) {
                    const userBalances = req.app.get('userBalances');
                    const currentBalance = userBalances.get(userId) || 0;
                    userBalances.set(userId, currentBalance + amount);

                    console.log(`User ${userId} received ${amount} credits. New balance: ${currentBalance + amount}`);

                    // Notify the user via Discord
                    const client = req.app.get('discordClient');
                    try {
                        const user = await client.users.fetch(userId);
                        if (user) {
                            await user.send(`✅ **Pagamento Aprovado!**\nSua recarga de **R$${amount.toFixed(2)}** foi concluída com sucesso.\nSeu novo saldo é: **R$${(currentBalance + amount).toFixed(2)}**.`);
                        }
                    } catch (err) {
                        console.error(`Failed to send DM to user ${userId}:`, err);
                    }
                }
            }
        } catch (error) {
            console.error('Error handling payment notification:', error.response ? error.response.data : error.message);
            // We return 500 so MP retries later if it was a temporary error
            return res.status(500).send("Error processing payment.");
        }
    }

    res.status(200).send("OK");
});

module.exports = router;
