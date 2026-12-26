// Circuit.country is the country name from the API; keys cover the spellings it has used.
const COUNTRY_CODE: Record<string, string> = {
  Australia: 'AU', Austria: 'AT', Azerbaijan: 'AZ', Bahrain: 'BH', Belgium: 'BE', Brazil: 'BR', Canada: 'CA', China: 'CN',
  Hungary: 'HU', Italy: 'IT', Japan: 'JP', Malaysia: 'MY', Mexico: 'MX', Monaco: 'MC', Netherlands: 'NL', Qatar: 'QA', Singapore: 'SG',
  Spain: 'ES', 'Saudi Arabia': 'SA', UK: 'GB', 'United Kingdom': 'GB', USA: 'US', 'United States': 'US', UAE: 'AE', 'United Arab Emirates': 'AE',
};

/** Flag images live in public/flags, named by lowercase ISO code. */
export const flagSrc = (country: string) => {
  const code = COUNTRY_CODE[country];
  return code ? `/flags/${code.toLowerCase()}.png` : undefined;
};

// Driver.nationality as the API spells it, for the nationalities with a round flag.
const NATIONALITY_CODE: Record<string, string> = {
  American: 'us', Argentine: 'ar', Australian: 'au', Austrian: 'at', Belgian: 'be', Brazilian: 'br', British: 'gb', Canadian: 'ca',
  Chinese: 'cn', Danish: 'dk', Dutch: 'nl', Finnish: 'fi', French: 'fr', German: 'de', Italian: 'it', Japanese: 'jp', Mexican: 'mx',
  Monegasque: 'mc', 'New Zealander': 'nz', Spanish: 'es', Thai: 'th',
};

/** Round flags live in public/flags/round. */
export const roundFlagSrc = (nationality: string) => {
  const code = NATIONALITY_CODE[nationality];
  return code ? `/flags/round/${code}.svg` : undefined;
};
