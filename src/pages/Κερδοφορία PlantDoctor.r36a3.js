import { listProfitOrders, saveProfitOrder } from 'backend/orderProfit.web';

$w.onReady(function () {
    const frame = $w('#html1');
    let saving = false;
    const send = async () => {
        try {
            frame.postMessage({ kind: 'PD_ROWS', rows: await listProfitOrders() });
        } catch (error) {
            frame.postMessage({ kind: 'PD_ERROR', message: 'Δεν ήταν δυνατή η ανάγνωση της βάσης.' });
        }
    };
    frame.onMessage(async ({ data }) => {
        if (!data || typeof data !== 'object') return;
        if (data.kind === 'PD_READY') {
            await send();
        } else if (data.kind === 'PD_SAVE' && !saving) {
            saving = true;
            try {
                await saveProfitOrder(data.id, data.values, data.costsFinal);
                await send();
                frame.postMessage({ kind: 'PD_SAVED' });
            } catch (error) {
                frame.postMessage({ kind: 'PD_ERROR', message: 'Η καταχώριση δεν αποθηκεύτηκε. Ελέγξτε τα ποσά και προσπαθήστε ξανά.' });
            } finally {
                saving = false;
            }
        }
    });
    send();
});
