import type { CompanyEntry } from "./companyFacts.js";

export interface EarningsCompany extends CompanyEntry {
  name: { en: string; he: string };
  re: RegExp;
}


/** First coverage: ten large US companies. A question naming any other company gets an explicit coverage answer. */
export const EARNINGS_COMPANIES: EarningsCompany[] = [
  { cik: "0000320193", ticker: "AAPL", entity: "Apple Inc.", fiscalYearEndMonth: 9, name: { en: "Apple", he: "אפל" }, re: /(?:\bapple\b|\baapl\b)|(?<![א-ת])אפל(?![א-ת])/i },
  { cik: "0000789019", ticker: "MSFT", entity: "Microsoft Corp.", fiscalYearEndMonth: 6, name: { en: "Microsoft", he: "מיקרוסופט" }, re: /(?:\bmicrosoft\b|\bmsft\b)|(?<![א-ת])מיקרוסופט(?![א-ת])/i },
  { cik: "0001045810", ticker: "NVDA", entity: "NVIDIA Corp.", fiscalYearEndMonth: 1, name: { en: "NVIDIA", he: "אנבידיה" }, re: /(?:\bnvidia\b|\bnvda\b)|(?<![א-ת])אנבידיה(?![א-ת])|(?<![א-ת])אנוידיה(?![א-ת])/i },
  { cik: "0001652044", ticker: "GOOGL", entity: "Alphabet Inc.", fiscalYearEndMonth: 12, name: { en: "Alphabet (Google)", he: "אלפאבית (גוגל)" }, re: /(?:\balphabet\b|\bgoogle\b|\bgoogl?\b)|(?<![א-ת])(?:אלפאבית|גוגל)(?![א-ת])/i },
  { cik: "0001018724", ticker: "AMZN", entity: "Amazon.com Inc.", fiscalYearEndMonth: 12, name: { en: "Amazon", he: "אמזון" }, re: /(?:\bamazon\b|\bamzn\b)|(?<![א-ת])אמזון(?![א-ת])/i },
  { cik: "0001326801", ticker: "META", entity: "Meta Platforms Inc.", fiscalYearEndMonth: 12, name: { en: "Meta", he: "מטא" }, re: /(?:\bmeta\b|\bfacebook\b)|(?<![א-ת])(?:מטא|פייסבוק)(?![א-ת])/i },
  { cik: "0001318605", ticker: "TSLA", entity: "Tesla Inc.", fiscalYearEndMonth: 12, name: { en: "Tesla", he: "טסלה" }, re: /(?:\btesla\b|\btsla\b)|(?<![א-ת])טסלה(?![א-ת])/i },
  { cik: "0000019617", ticker: "JPM", entity: "JPMorgan Chase & Co.", fiscalYearEndMonth: 12, name: { en: "JPMorgan Chase", he: "ג'יי פי מורגן" }, re: /(?:\bjp\s?morgan\b|\bjpm\b)|(?<![א-ת])(?:ג'?יי פי מורגן|ג׳יי פי מורגן)(?![א-ת])/i },
  { cik: "0000021344", ticker: "KO", entity: "Coca-Cola Co.", fiscalYearEndMonth: 12, name: { en: "Coca-Cola", he: "קוקה־קולה" }, re: /(?:\bcoca[\s-]?cola\b|\bko\b)|(?<![א-ת])קוקה[־-]?קולה(?![א-ת])/i },
  { cik: "0001065280", ticker: "NFLX", entity: "Netflix Inc.", fiscalYearEndMonth: 12, name: { en: "Netflix", he: "נטפליקס" }, re: /(?:\bnetflix\b|\bnflx\b)|(?<![א-ת])נטפליקס(?![א-ת])/i },
];

