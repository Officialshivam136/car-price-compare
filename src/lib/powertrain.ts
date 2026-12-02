export const FUELS = ["Petrol", "Diesel", "CNG", "Hybrid", "Electric"] as const;
export const GEARBOXES = ["Manual", "Automatic"] as const;

// Models sold only as electric cars, so the other choices are not offered. Models that come both
// ways are deliberately not listed.
const ELECTRIC_ONLY = new Set([
  "e Vitara", "Creta Electric", "Ioniq 5", "EV6", "EV9", "XUV400", "BE 6", "XEV 9e", "XEV 9S",
  "i4", "i5", "i7", "iX1", "EQA", "EQB", "EQS", "Atto 3", "eMax 7", "Seal", "Sealion 7", "eC3",
  "Taycan", "Model Y", "VF 6", "VF 7", "VF MPV 7", "Limo Green", "EX30", "EX40", "Cyberster", "M9",
]);

export const isElectricOnly = (model: string) => / EV$/.test(model) || ELECTRIC_ONLY.has(model);

export const fuelsFor = (model: string): readonly string[] => (isElectricOnly(model) ? ["Electric"] : FUELS);
export const gearboxesFor = (model: string): readonly string[] => (isElectricOnly(model) ? ["Automatic"] : GEARBOXES);
