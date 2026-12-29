import wixData from 'wix-data';
import { webMethod, Permissions } from 'wix-web-module';

const COLLECTION = 'PlantDoctorOrderProfit';
const AMOUNTS = ['netRevenue', 'productCost', 'transportCost', 'packagingCost', 'paymentFees', 'otherCosts'];
const SAFE_FIELDS = ['_id', 'orderNumber', 'orderValue', 'paidAmount', 'dispatchDate', ...AMOUNTS, 'directCosts', 'contribution', 'margin', 'costsFinal'];
const selectFields = item => Object.fromEntries(SAFE_FIELDS.map(key => [key, item[key] ?? null]));
const toCents = amount => {
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0 || amount > 10000000) {
        throw new Error('Invalid amount');
    }
    const cents = Math.round(amount * 100);
    if (Math.abs(amount * 100 - cents) > 0.00001) throw new Error('Use two decimal places');
    return cents;
};

export const listProfitOrders = webMethod(Permissions.Admin, async () => {
    let result = await wixData.query(COLLECTION).descending('dispatchDate').limit(1000).find();
    const rows = [...result.items];
    while (result.hasNext()) {
        result = await result.next();
        rows.push(...result.items);
    }
    return rows.map(selectFields);
});

export const saveProfitOrder = webMethod(Permissions.Admin, async (id, values, costsFinal) => {
    if (typeof id !== 'string' || !id || typeof costsFinal !== 'boolean' || !values || typeof values !== 'object') {
        throw new Error('Invalid request');
    }
    const cents = Object.fromEntries(AMOUNTS.map(key => [key, toCents(values[key])]));
    const item = await wixData.get(COLLECTION, id);
    if (!item) throw new Error('Order not found');
    const costs = AMOUNTS.slice(1).reduce((sum, key) => sum + cents[key], 0);
    const profit = cents.netRevenue - costs;
    const updated = await wixData.update(COLLECTION, {
        ...item,
        ...Object.fromEntries(AMOUNTS.map(key => [key, cents[key] / 100])),
        directCosts: costs / 100,
        contribution: profit / 100,
        margin: cents.netRevenue > 0 ? Math.round(profit / cents.netRevenue * 10000) / 100 : null,
        costsFinal
    });
    return selectFields(updated);
});
