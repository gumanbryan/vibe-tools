export const DISPOSITION = 'disposition';
export const ETF_DAY = 'etf-day';
export const strategyName = id => ({[DISPOSITION]:'處置股策略',[ETF_DAY]:'ETF 當沖策略'}[id] ?? '一般投資');
export const isEtf = security => ['etf','bond-etf'].includes(security?.productType);

// A buy lot has one strategy; sales inherit the matched lots, never a ticker-wide tag.
export function buyStrategy(input, security, creditType = 'cash') {
 const selected = value => value === true || value === 'yes';
 const disposition = selected(input.strategyDisposition), etf = selected(input.strategyEtfDay);
 if(disposition && etf) throw Error('每筆買進只能選擇一個策略');
 if(etf && (!isEtf(security) || creditType !== 'cash')) throw Error('ETF 當沖策略僅能標記 ETF 現股買進');
 return etf ? ETF_DAY : disposition ? DISPOSITION : undefined;
}
