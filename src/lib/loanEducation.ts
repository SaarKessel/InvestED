/** Educational fixed-rate annuity. Inputs are user assumptions, never market quotes. */
export interface LoanEstimate {
  monthlyPayment: number;
  totalPaid: number;
  totalInterest: number;
  principal: number;
  months: number;
  annualRatePct: number;
}

export function estimateFixedLoan(principal: number, annualRatePct: number, months: number): LoanEstimate | null {
  if (!Number.isFinite(principal) || principal <= 0 || principal > 100_000_000 ||
      !Number.isFinite(annualRatePct) || annualRatePct < 0 || annualRatePct > 100 ||
      !Number.isInteger(months) || months < 1 || months > 600) return null;
  const r = annualRatePct / 1200;
  const monthlyPayment = r === 0 ? principal / months : principal * (r / -Math.expm1(-months * Math.log1p(r)));
  if (!Number.isFinite(monthlyPayment)) return null;
  const totalPaid = monthlyPayment * months;
  return { monthlyPayment, totalPaid, totalInterest: Math.max(0, totalPaid - principal), principal, months, annualRatePct };
}

/** Unrounded balances; presentation rounds, so rounding never changes the repayment math. */
export function fixedLoanSchedule(loan: LoanEstimate) {
  const rows: { month: number; interest: number; principal: number; balance: number }[] = [];
  let balance = loan.principal;
  for (let month = 1; month <= loan.months; month++) {
    const interest = balance * loan.annualRatePct / 1200;
    const principal = month === loan.months ? balance : Math.min(balance, loan.monthlyPayment - interest);
    balance = Math.max(0, balance - principal);
    rows.push({ month, interest, principal, balance });
  }
  return rows;
}

/** Compare terms only: both estimates deliberately use the same principal and rate. */
export function compareFixedLoanTerms(base: LoanEstimate, alternativeMonths: number) {
  const alternative = estimateFixedLoan(base.principal, base.annualRatePct, alternativeMonths);
  if (!alternative) return null;
  return {
    alternative,
    monthlyDelta: alternative.monthlyPayment - base.monthlyPayment,
    interestDelta: alternative.totalInterest - base.totalInterest,
    totalDelta: alternative.totalPaid - base.totalPaid,
  };
}
