export type Region = 'europe' | 'africa' | 'asia' | 'north-america' | 'latin-america' | 'oceania';

const CODES: Record<Region, string> = {
  europe: 'AD AL AT BA BE BG BY CH CY CZ DE DK EE ES EU FI FO FR GB GE GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SK SM UA XK',
  africa: 'AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SL SN SO SS ST SZ TD TG TN TZ UG ZA ZM ZW',
  asia: 'AE AF AM AZ BD BH BN BT CN HK ID IL IN IQ IR JO JP KG KH KP KR KW KZ LA LB LK MM MN MO MV MY NP OM PH PK PS QA SA SG SY TH TJ TL TM TR TW UZ VN YE',
  'north-america': 'BM CA GL US',
  'latin-america': 'AR AW BB BO BR BS BZ CL CO CR CU DM DO EC GD GF GP GT GY HN HT JM LC MQ MX NI PA PE PR PY SR SV TT UY VC VE VG VI',
  oceania: 'AU CK FJ FM GU KI MH NC NZ PF PG PW SB TO TV VU WS',
};

const lookup = new Map(Object.entries(CODES).flatMap(([region, codes]) => codes.split(' ').map((c) => [c, region as Region] as const)));

export function regionOf(country: string): Region {
  const region = lookup.get(country);
  if (!region) throw new Error(`Country code without a region: ${country}`);
  return region;
}
