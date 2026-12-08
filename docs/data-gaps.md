# Data gaps over the published cache

Written by `bun run gaps:report` (scripts/data-gaps.ts), Y mode, 281 companies of data/fundamentals, the 29 rows of CON. A new gap or a newly proven alias shows here in the diff

## Summary

| Row | Companies with values | Interior gaps | Stops early | Empty |
|---|---|---|---|---|
| revenue | 276 | 0 | 1 | 5 |
| costOfRevenue | 201 | 1 | 22 | 80 |
| grossProfit | 209 | 2 | 22 | 72 |
| operatingIncome | 233 | 1 | 14 | 48 |
| netIncome | 281 | 1 | 1 | 0 |
| epsDiluted | 268 | 11 | 5 | 13 |
| epsBasic | 272 | 10 | 5 | 9 |
| ocf | 281 | 2 | 3 | 0 |
| capex | 254 | 5 | 12 | 27 |
| depreciation | 273 | 2 | 7 | 8 |
| dividendsPaid | 190 | 11 | 10 | 91 |
| shareRepurchase | 239 | 55 | 35 | 42 |
| assets | 280 | 0 | 1 | 1 |
| currentAssets | 232 | 0 | 4 | 49 |
| liabilities | 246 | 2 | 4 | 35 |
| currentLiabilities | 232 | 0 | 3 | 49 |
| equity | 280 | 0 | 1 | 1 |
| cash | 275 | 6 | 10 | 6 |
| shortTermDebt | 196 | 45 | 39 | 85 |
| longTermDebt | 225 | 17 | 40 | 56 |
| inventory | 161 | 4 | 12 | 120 |
| receivables | 220 | 5 | 14 | 61 |
| payables | 204 | 4 | 13 | 77 |
| goodwill | 240 | 10 | 11 | 41 |
| intangibles | 189 | 12 | 26 | 92 |
| ppe | 257 | 3 | 32 | 24 |
| sharesOut | 273 | 0 | 1 | 8 |
| rnd | 143 | 1 | 4 | 138 |
| sga | 123 | 4 | 6 | 158 |

## Interior gaps

| Ticker | Row | Missing years |
|---|---|---|
| AAPL | intangibles | 2018, 2019, 2020, 2021, 2022, 2023, 2024 |
| ADBE | shortTermDebt | 2016, 2017 |
| ADC | capex | 2014, 2015, 2016, 2017 |
| ADC | longTermDebt | 2019 |
| ADI | epsDiluted | 2014, 2015, 2016, 2017, 2018, 2019 |
| ADI | epsBasic | 2014, 2015, 2016, 2017, 2018, 2019 |
| ADP | shortTermDebt | 2012 |
| ADP | longTermDebt | 2012, 2013, 2014, 2015 |
| AEM | receivables | 2012, 2013 |
| AG | goodwill | 2021 |
| ALLY | goodwill | 2013, 2014 |
| AMAT | shortTermDebt | 2013, 2021 |
| AMAT | sga | 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022 |
| AMD | shortTermDebt | 2016 |
| AMD | intangibles | 2016, 2017, 2018, 2019, 2020 |
| AMZN | shareRepurchase | 2010, 2015, 2016, 2017, 2018, 2019 |
| ASML | rnd | 2015, 2016 |
| ATAT | dividendsPaid | 2022 |
| ATAT | shareRepurchase | 2022, 2023, 2024 |
| AWI | dividendsPaid | 2016, 2017 |
| AWI | shareRepurchase | 2014, 2015 |
| AWI | intangibles | 2017 |
| AXP | epsDiluted | 2014, 2015, 2016, 2017, 2018 |
| AXP | epsBasic | 2014, 2015, 2016, 2017, 2018 |
| AXP | shareRepurchase | 2019 |
| BAC | shareRepurchase | 2010, 2011 |
| BAC | shortTermDebt | 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021 |
| BEN | intangibles | 2014, 2015, 2016, 2017, 2018 |
| BMY | shareRepurchase | 2014, 2015 |
| BNY | shortTermDebt | 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2022 |
| BNY | ppe | 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019 |
| BRK-B | shareRepurchase | 2013, 2014, 2015, 2016, 2017 |
| BRK-B | liabilities | 2021 |
| CAT | shareRepurchase | 2010 |
| CBOE | dividendsPaid | 2013, 2014 |
| CBOE | shareRepurchase | 2017 |
| CBOE | liabilities | 2017 |
| CBOE | shortTermDebt | 2019, 2021 |
| CDE | operatingIncome | 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021 |
| CDNS | shareRepurchase | 2009 |
| CHCI | grossProfit | 2019 |
| CHCI | shareRepurchase | 2013 |
| CHCI | shortTermDebt | 2015, 2016, 2017 |
| CHCI | longTermDebt | 2013, 2014, 2015 |
| CHCI | sga | 2013, 2014, 2015, 2016, 2017, 2018, 2019 |
| COP | epsDiluted | 2018 |
| COP | payables | 2023 |
| COST | goodwill | 2014, 2015, 2016, 2017, 2018 |
| CPRT | shareRepurchase | 2022, 2023 |
| CPRT | intangibles | 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021 |
| CPRX | capex | 2017 |
| CRM | costOfRevenue | 2015, 2016 |
| CRM | shortTermDebt | 2015, 2016 |
| CRM | longTermDebt | 2015, 2016 |
| CRM | intangibles | 2014, 2015 |
| CVLT | shareRepurchase | 2010 |
| CVX | cash | 2019 |
| D | shareRepurchase | 2014, 2015, 2016, 2017, 2018, 2019 |
| DBA | epsBasic | 2012 |
| DBA | dividendsPaid | 2020, 2021 |
| DBA | cash | 2010, 2021, 2022 |
| DELL | epsDiluted | 2022 |
| DELL | epsBasic | 2022 |
| DIS | shareRepurchase | 2021 |
| DOCN | shortTermDebt | 2022, 2023 |
| DVA | shareRepurchase | 2012, 2013, 2014 |
| EME | shortTermDebt | 2019 |
| ESQ | shareRepurchase | 2021, 2022 |
| EVER | shareRepurchase | 2018, 2019, 2020, 2021, 2022, 2023, 2024 |
| F | shareRepurchase | 2008, 2009 |
| FCX | shareRepurchase | 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018 |
| FINV | shortTermDebt | 2020, 2021 |
| FIX | shortTermDebt | 2020 |
| FNV | capex | 2017, 2018, 2019, 2020, 2021, 2022, 2023 |
| FNV | inventory | 2018 |
| FSS | intangibles | 2013, 2014 |
| GE | shareRepurchase | 2017, 2018, 2019 |
| GE | cash | 2012, 2013, 2014 |
| GE | sga | 2011, 2012 |
| GFI | epsDiluted | 2013, 2014, 2015, 2016, 2017 |
| GFI | epsBasic | 2013, 2014, 2015, 2016, 2017 |
| GFI | shortTermDebt | 2016, 2017, 2018, 2019, 2020, 2021 |
| GOLD | netIncome | 2015 |
| GOLD | dividendsPaid | 2020 |
| GOOG | epsDiluted | 2015 |
| GOOG | epsBasic | 2015 |
| GOOG | dividendsPaid | 2018, 2019, 2020, 2021 |
| GOOGL | epsDiluted | 2015 |
| GOOGL | epsBasic | 2015 |
| GOOGL | dividendsPaid | 2018, 2019, 2020, 2021 |
| GS | shortTermDebt | 2016, 2017, 2018, 2019 |
| GS | ppe | 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021 |
| HL | shortTermDebt | 2010, 2011, 2012, 2013, 2014, 2017, 2018, 2019, 2020, 2021, 2022 |
| HL | inventory | 2021 |
| HRMY | shareRepurchase | 2021, 2022 |
| IBKR | shortTermDebt | 2015 |
| ICE | cash | 2018, 2019, 2020, 2021 |
| IDCC | shortTermDebt | 2021 |
| IDR | epsDiluted | 2019, 2020, 2021, 2022 |
| IDR | epsBasic | 2019, 2020, 2021, 2022 |
| IDR | capex | 2019, 2020 |
| IDR | longTermDebt | 2018, 2019 |
| IDR | inventory | 2013, 2014, 2015 |
| IESC | cash | 2019, 2020, 2021 |
| INTU | shortTermDebt | 2013, 2014 |
| JPM | shareRepurchase | 2011, 2012, 2013, 2014 |
| KGC | ocf | 2022 |
| KMB | intangibles | 2015, 2016, 2017, 2018 |
| KMI | shareRepurchase | 2015 |
| LEN | cash | 2021, 2022, 2023 |
| LEN | longTermDebt | 2021, 2022, 2023 |
| LEN | receivables | 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2021, 2022, 2023 |
| LEN | goodwill | 2012, 2015, 2016, 2017, 2018, 2021, 2022, 2023 |
| LMT | shortTermDebt | 2010, 2011, 2013, 2014 |
| LMT | intangibles | 2010, 2011, 2012, 2013 |
| LPX | intangibles | 2013, 2014, 2015, 2016 |
| LQDT | shareRepurchase | 2013, 2015, 2016, 2017 |
| LRN | shareRepurchase | 2016, 2017, 2019, 2020, 2021, 2022, 2023, 2024, 2025 |
| LRN | longTermDebt | 2014, 2015, 2016, 2017, 2018, 2019, 2020 |
| M | shortTermDebt | 2022 |
| MA | shortTermDebt | 2010, 2011, 2012, 2013, 2014, 2015, 2016 |
| MA | longTermDebt | 2010, 2011, 2012 |
| MCD | shortTermDebt | 2012, 2013, 2014 |
| MCD | sga | 2020, 2021 |
| MCO | shortTermDebt | 2014, 2015, 2020, 2021, 2022 |
| MEDP | shortTermDebt | 2019, 2020 |
| MET | shareRepurchase | 2011 |
| META | longTermDebt | 2014, 2015, 2016, 2017, 2018, 2019, 2020 |
| MLI | shareRepurchase | 2015 |
| MPWR | dividendsPaid | 2013, 2014, 2015, 2016 |
| MPWR | shareRepurchase | 2012, 2016, 2017, 2018, 2019, 2020 |
| MPWR | intangibles | 2019, 2020, 2021, 2022 |
| MSCI | shortTermDebt | 2015, 2016, 2017, 2018, 2019, 2020 |
| NDAQ | shortTermDebt | 2014, 2015 |
| NEM | goodwill | 2016, 2017 |
| NFLX | shareRepurchase | 2014, 2015, 2016, 2017, 2018 |
| NFLX | longTermDebt | 2010, 2011 |
| NICE | shortTermDebt | 2017 |
| NOW | shareRepurchase | 2020 |
| NRIM | longTermDebt | 2014 |
| NUE | shareRepurchase | 2010, 2011, 2012 |
| NVDA | capex | 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021 |
| NXPI | receivables | 2012, 2013, 2014 |
| OLED | shareRepurchase | 2016, 2017, 2022 |
| OPXS | shareRepurchase | 2019 |
| OR | epsDiluted | 2019 |
| OR | epsBasic | 2019, 2020 |
| OXY | shortTermDebt | 2010, 2011, 2013, 2014, 2016 |
| PAGS | dividendsPaid | 2016 |
| PAGS | shortTermDebt | 2018, 2019 |
| PCTY | shareRepurchase | 2014, 2015, 2016, 2017, 2018, 2020, 2021 |
| PCTY | longTermDebt | 2014, 2015, 2016, 2017, 2018, 2019, 2021, 2022, 2023 |
| PM | shareRepurchase | 2018 |
| POWL | goodwill | 2015, 2016 |
| POWL | intangibles | 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023 |
| PRU | epsDiluted | 2010, 2011, 2012 |
| PRU | epsBasic | 2010, 2011, 2012 |
| PRU | depreciation | 2023 |
| PSA | shareRepurchase | 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021 |
| PWR | shareRepurchase | 2012, 2013 |
| PWR | longTermDebt | 2012 |
| QRVO | shortTermDebt | 2015, 2016, 2017, 2018 |
| RF | shareRepurchase | 2010 |
| RF | shortTermDebt | 2021, 2022 |
| RMBS | shareRepurchase | 2009 |
| SBUX | shortTermDebt | 2011, 2012, 2013, 2014 |
| SCHW | shareRepurchase | 2010, 2011, 2012, 2013, 2014, 2015 |
| SCHW | shortTermDebt | 2019 |
| SIRI | grossProfit | 2018 |
| SIRI | shortTermDebt | 2013 |
| SIVR | payables | 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021 |
| SNPS | shareRepurchase | 2009 |
| SNPS | shortTermDebt | 2023 |
| SPG | shareRepurchase | 2021, 2024 |
| SPG | longTermDebt | 2012, 2013, 2014 |
| SPGI | shortTermDebt | 2019, 2020 |
| SPSC | shareRepurchase | 2012, 2013, 2014, 2015, 2016 |
| STM | shareRepurchase | 2009, 2010, 2011, 2012, 2013, 2015, 2016 |
| STT | receivables | 2011, 2012, 2013 |
| STX | shortTermDebt | 2015, 2016 |
| SWKS | shortTermDebt | 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020 |
| TBBK | shareRepurchase | 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020 |
| TBBK | shortTermDebt | 2012, 2013, 2014, 2015, 2016 |
| TEAM | longTermDebt | 2020 |
| TFPM | inventory | 2022 |
| TMUS | dividendsPaid | 2020 |
| TMUS | shareRepurchase | 2013, 2014 |
| TMUS | receivables | 2011 |
| TRGP | shareRepurchase | 2016, 2017 |
| TRGP | shortTermDebt | 2016 |
| TRGP | payables | 2012, 2013, 2014, 2015, 2016, 2017, 2018 |
| TROW | goodwill | 2013, 2014 |
| TSEM | epsDiluted | 2015 |
| TSLA | shortTermDebt | 2013 |
| TTD | shareRepurchase | 2015, 2017, 2018, 2019, 2020 |
| TWLO | shareRepurchase | 2020 |
| UBER | shareRepurchase | 2020, 2021 |
| UPWK | shortTermDebt | 2022, 2023 |
| URI | ppe | 2014, 2015 |
| V | shareRepurchase | 2016 |
| V | shortTermDebt | 2011, 2012, 2013, 2014, 2015 |
| V | longTermDebt | 2011, 2012, 2013, 2014 |
| VRSN | dividendsPaid | 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022 |
| VRSN | goodwill | 2011 |
| VRT | ocf | 2017 |
| VZ | shareRepurchase | 2010, 2011, 2012, 2014 |
| WDC | shareRepurchase | 2010, 2022 |
| WDC | payables | 2023 |
| WLDN | shortTermDebt | 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020 |
| WLDN | longTermDebt | 2013, 2014, 2015, 2016, 2017 |
| WLDN | goodwill | 2012 |
| WMB | shareRepurchase | 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020 |
| WMB | goodwill | 2016, 2020 |
| WPM | depreciation | 2022, 2023 |

## Revenue empty while net income is reported

- NVS (2834)

## Rows that stop before the last year

| Ticker | Row | Last year with a value | Last year |
|---|---|---|---|
| AAPL | goodwill | 2017 | 2026 |
| ADC | capex | 2024 | 2025 |
| ADC | longTermDebt | 2021 | 2025 |
| ADC | ppe | 2018 | 2025 |
| AEM | operatingIncome | 2022 | 2025 |
| AEM | depreciation | 2013 | 2025 |
| AEM | shareRepurchase | 2013 | 2025 |
| AEM | intangibles | 2022 | 2025 |
| AMP | cash | 2016 | 2025 |
| AMP | longTermDebt | 2009 | 2025 |
| AMP | receivables | 2020 | 2025 |
| AMZN | shareRepurchase | 2024 | 2025 |
| ANET | shortTermDebt | 2013 | 2025 |
| ANET | longTermDebt | 2013 | 2025 |
| AON | intangibles | 2022 | 2025 |
| APP | capex | 2024 | 2025 |
| APP | shortTermDebt | 2024 | 2025 |
| ARCC | shareRepurchase | 2022 | 2025 |
| ASM | epsBasic | 2022 | 2024 |
| ASM | capex | 2023 | 2024 |
| ASM | longTermDebt | 2021 | 2024 |
| AU | dividendsPaid | 2024 | 2025 |
| AXP | operatingIncome | 2020 | 2025 |
| AXP | cash | 2010 | 2025 |
| AXP | receivables | 2019 | 2025 |
| BE | goodwill | 2021 | 2025 |
| BEN | currentAssets | 2011 | 2026 |
| BEN | currentLiabilities | 2011 | 2026 |
| BEN | shortTermDebt | 2012 | 2026 |
| BKNG | costOfRevenue | 2017 | 2025 |
| BKNG | grossProfit | 2017 | 2025 |
| BKNG | receivables | 2018 | 2025 |
| BLK | shareRepurchase | 2024 | 2025 |
| BMRN | shareRepurchase | 2022 | 2025 |
| BMRN | payables | 2014 | 2025 |
| BOOT | dividendsPaid | 2015 | 2026 |
| BOOT | longTermDebt | 2016 | 2026 |
| BRK-B | operatingIncome | 2012 | 2025 |
| BRK-B | shareRepurchase | 2024 | 2025 |
| BRK-B | cash | 2017 | 2025 |
| C | costOfRevenue | 2020 | 2025 |
| C | grossProfit | 2020 | 2025 |
| CALM | shortTermDebt | 2020 | 2026 |
| CALM | longTermDebt | 2019 | 2026 |
| CBOE | shortTermDebt | 2022 | 2025 |
| CDE | costOfRevenue | 2017 | 2025 |
| CDE | grossProfit | 2017 | 2025 |
| CDE | shareRepurchase | 2015 | 2025 |
| CDE | longTermDebt | 2022 | 2025 |
| CDNS | costOfRevenue | 2012 | 2025 |
| CDNS | grossProfit | 2012 | 2025 |
| CDNS | payables | 2018 | 2025 |
| CGAU | ppe | 2022 | 2023 |
| CHCI | epsDiluted | 2023 | 2025 |
| CHCI | epsBasic | 2023 | 2025 |
| CHCI | shareRepurchase | 2015 | 2025 |
| CHCI | shortTermDebt | 2020 | 2025 |
| CHCI | longTermDebt | 2021 | 2025 |
| CHCI | receivables | 2022 | 2025 |
| CHCI | payables | 2020 | 2025 |
| CHCI | goodwill | 2020 | 2025 |
| CME | shareRepurchase | 2013 | 2025 |
| CME | intangibles | 2019 | 2025 |
| CNS | receivables | 2019 | 2025 |
| CNS | intangibles | 2018 | 2025 |
| COP | capex | 2022 | 2025 |
| COP | goodwill | 2011 | 2025 |
| COP | intangibles | 2012 | 2025 |
| COP | ppe | 2021 | 2025 |
| CPRT | shortTermDebt | 2020 | 2026 |
| CPRT | longTermDebt | 2024 | 2026 |
| CRM | payables | 2019 | 2026 |
| CRM | ppe | 2021 | 2026 |
| CRWD | shareRepurchase | 2021 | 2026 |
| CVCO | ppe | 2024 | 2026 |
| CVS | payables | 2017 | 2025 |
| CVS | ppe | 2022 | 2025 |
| CVX | cash | 2023 | 2025 |
| D | capex | 2019 | 2025 |
| D | shareRepurchase | 2020 | 2025 |
| DAVE | operatingIncome | 2021 | 2025 |
| DBA | cash | 2024 | 2025 |
| DECK | shortTermDebt | 2021 | 2026 |
| DPZ | intangibles | 2013 | 2025 |
| DRD | ppe | 2024 | 2025 |
| DUOL | shareRepurchase | 2023 | 2025 |
| ELMD | shortTermDebt | 2021 | 2026 |
| ELMD | longTermDebt | 2017 | 2026 |
| EME | shortTermDebt | 2023 | 2025 |
| EME | longTermDebt | 2023 | 2025 |
| ENSG | capex | 2019 | 2025 |
| ESQ | shareRepurchase | 2023 | 2025 |
| ETN | operatingIncome | 2019 | 2025 |
| EVER | shortTermDebt | 2017 | 2025 |
| EVER | longTermDebt | 2017 | 2025 |
| EXEL | shortTermDebt | 2014 | 2025 |
| EXEL | longTermDebt | 2017 | 2025 |
| F | longTermDebt | 2020 | 2025 |
| F | ppe | 2024 | 2025 |
| FCX | epsDiluted | 2021 | 2025 |
| FCX | epsBasic | 2021 | 2025 |
| FCX | inventory | 2013 | 2025 |
| FCX | goodwill | 2014 | 2025 |
| FFIV | liabilities | 2019 | 2026 |
| FFIV | shortTermDebt | 2023 | 2026 |
| FFIV | longTermDebt | 2022 | 2026 |
| FIX | receivables | 2017 | 2025 |
| FNV | longTermDebt | 2019 | 2025 |
| GE | costOfRevenue | 2020 | 2025 |
| GE | grossProfit | 2020 | 2025 |
| GE | operatingIncome | 2012 | 2025 |
| GE | cash | 2017 | 2025 |
| GE | receivables | 2020 | 2025 |
| GE | ppe | 2020 | 2025 |
| GFI | operatingIncome | 2010 | 2024 |
| GFI | currentAssets | 2020 | 2024 |
| GFI | goodwill | 2019 | 2024 |
| GOLD | shareRepurchase | 2024 | 2026 |
| GOLD | shortTermDebt | 2015 | 2026 |
| GOLD | longTermDebt | 2019 | 2026 |
| GOLD | payables | 2019 | 2026 |
| GOOG | inventory | 2022 | 2025 |
| GOOG | intangibles | 2022 | 2025 |
| GOOGL | inventory | 2022 | 2025 |
| GOOGL | intangibles | 2022 | 2025 |
| GS | shortTermDebt | 2024 | 2025 |
| GS | longTermDebt | 2018 | 2025 |
| HBAN | shareRepurchase | 2023 | 2025 |
| HEI | shareRepurchase | 2011 | 2025 |
| HIMS | ppe | 2022 | 2025 |
| HIMS | sga | 2021 | 2025 |
| HL | longTermDebt | 2019 | 2025 |
| HL | rnd | 2020 | 2025 |
| HRMY | depreciation | 2024 | 2025 |
| HRMY | shareRepurchase | 2023 | 2025 |
| HRMY | ppe | 2024 | 2025 |
| IAUM | cash | 2022 | 2025 |
| IBKR | shareRepurchase | 2010 | 2025 |
| IBKR | shortTermDebt | 2019 | 2025 |
| ICE | ppe | 2018 | 2025 |
| IDCC | payables | 2010 | 2025 |
| IDCC | rnd | 2022 | 2025 |
| IDR | shareRepurchase | 2023 | 2025 |
| IDR | payables | 2014 | 2025 |
| IESC | shortTermDebt | 2016 | 2026 |
| INCY | shortTermDebt | 2014 | 2025 |
| INCY | longTermDebt | 2018 | 2025 |
| INCY | intangibles | 2017 | 2025 |
| INTU | costOfRevenue | 2017 | 2026 |
| INTU | grossProfit | 2017 | 2026 |
| IOT | shareRepurchase | 2024 | 2026 |
| IVZ | currentAssets | 2012 | 2025 |
| IVZ | currentLiabilities | 2012 | 2025 |
| IVZ | shortTermDebt | 2012 | 2025 |
| IVZ | payables | 2012 | 2025 |
| JNJ | operatingIncome | 2014 | 2025 |
| JPM | longTermDebt | 2013 | 2025 |
| JPM | ppe | 2022 | 2025 |
| KEY | shareRepurchase | 2023 | 2025 |
| KEY | ppe | 2018 | 2025 |
| KGC | goodwill | 2021 | 2025 |
| KHC | ppe | 2019 | 2025 |
| KLAC | operatingIncome | 2014 | 2026 |
| KLAC | shortTermDebt | 2025 | 2026 |
| KMI | receivables | 2019 | 2025 |
| KR | costOfRevenue | 2018 | 2025 |
| KR | grossProfit | 2018 | 2025 |
| KR | ppe | 2019 | 2025 |
| LEN | operatingIncome | 2020 | 2025 |
| LEN | epsDiluted | 2024 | 2025 |
| LEN | intangibles | 2014 | 2025 |
| LEN | sharesOut | 2024 | 2025 |
| LIF | longTermDebt | 2024 | 2025 |
| LPX | intangibles | 2024 | 2025 |
| LRN | shortTermDebt | 2013 | 2026 |
| LYFT | ppe | 2019 | 2025 |
| MC | dividendsPaid | 2024 | 2025 |
| MC | shareRepurchase | 2018 | 2025 |
| MCD | costOfRevenue | 2018 | 2025 |
| MCD | grossProfit | 2018 | 2025 |
| MCO | rnd | 2018 | 2025 |
| MEDP | shortTermDebt | 2023 | 2025 |
| MEDP | longTermDebt | 2019 | 2025 |
| MET | longTermDebt | 2011 | 2025 |
| META | payables | 2020 | 2025 |
| META | ppe | 2018 | 2025 |
| MLI | longTermDebt | 2024 | 2025 |
| MS | shareRepurchase | 2013 | 2025 |
| MS | shortTermDebt | 2020 | 2025 |
| MS | receivables | 2012 | 2025 |
| MS | ppe | 2015 | 2025 |
| MSCI | shortTermDebt | 2024 | 2025 |
| MSCI | sga | 2014 | 2025 |
| MU | intangibles | 2025 | 2026 |
| MU | ppe | 2019 | 2026 |
| NEE | shareRepurchase | 2014 | 2025 |
| NEM | inventory | 2014 | 2025 |
| NEM | intangibles | 2015 | 2025 |
| NICE | dividendsPaid | 2019 | 2025 |
| NICE | longTermDebt | 2024 | 2025 |
| NICE | inventory | 2019 | 2025 |
| NOW | shortTermDebt | 2022 | 2025 |
| NTRS | longTermDebt | 2018 | 2025 |
| NTRS | intangibles | 2010 | 2025 |
| NUE | intangibles | 2013 | 2025 |
| NVO | ppe | 2023 | 2025 |
| O | longTermDebt | 2016 | 2025 |
| OPXS | dividendsPaid | 2018 | 2025 |
| OPXS | shareRepurchase | 2022 | 2025 |
| OPXS | intangibles | 2024 | 2025 |
| OR | revenue | 2023 | 2025 |
| OR | costOfRevenue | 2023 | 2025 |
| OR | grossProfit | 2023 | 2025 |
| OR | operatingIncome | 2023 | 2025 |
| OR | netIncome | 2023 | 2025 |
| OR | epsDiluted | 2023 | 2025 |
| OR | epsBasic | 2023 | 2025 |
| OR | ocf | 2023 | 2025 |
| OR | capex | 2018 | 2025 |
| OR | depreciation | 2023 | 2025 |
| OR | dividendsPaid | 2023 | 2025 |
| OR | assets | 2023 | 2025 |
| OR | currentAssets | 2023 | 2025 |
| OR | liabilities | 2023 | 2025 |
| OR | currentLiabilities | 2023 | 2025 |
| OR | equity | 2023 | 2025 |
| OR | cash | 2018 | 2025 |
| OR | longTermDebt | 2023 | 2025 |
| OR | inventory | 2023 | 2025 |
| OR | receivables | 2023 | 2025 |
| OR | payables | 2023 | 2025 |
| OR | goodwill | 2023 | 2025 |
| OR | sga | 2023 | 2025 |
| OXY | costOfRevenue | 2024 | 2025 |
| OXY | grossProfit | 2024 | 2025 |
| P | longTermDebt | 2025 | 2026 |
| PAAS | shortTermDebt | 2018 | 2025 |
| PAAS | goodwill | 2022 | 2025 |
| PAGS | costOfRevenue | 2023 | 2024 |
| PAGS | grossProfit | 2023 | 2024 |
| PAGS | dividendsPaid | 2017 | 2024 |
| PAGS | intangibles | 2017 | 2024 |
| PANW | longTermDebt | 2023 | 2026 |
| PCTY | shortTermDebt | 2013 | 2026 |
| PLD | capex | 2018 | 2025 |
| PLD | shareRepurchase | 2022 | 2025 |
| PLMR | intangibles | 2022 | 2025 |
| PLTR | longTermDebt | 2021 | 2025 |
| PLTR | goodwill | 2022 | 2025 |
| PM | shareRepurchase | 2024 | 2025 |
| PM | ppe | 2020 | 2025 |
| POWL | shareRepurchase | 2018 | 2026 |
| POWL | shortTermDebt | 2022 | 2026 |
| POWL | longTermDebt | 2022 | 2026 |
| PRU | sga | 2009 | 2025 |
| PSA | costOfRevenue | 2018 | 2025 |
| PSA | grossProfit | 2018 | 2025 |
| PSA | operatingIncome | 2017 | 2025 |
| PSA | capex | 2019 | 2025 |
| PSA | dividendsPaid | 2014 | 2025 |
| PSA | shortTermDebt | 2013 | 2025 |
| PSA | intangibles | 2010 | 2025 |
| PWR | ppe | 2018 | 2025 |
| PYPL | shortTermDebt | 2019 | 2025 |
| PYPL | rnd | 2018 | 2025 |
| QRVO | shortTermDebt | 2025 | 2026 |
| QRVO | sga | 2024 | 2026 |
| REGN | costOfRevenue | 2019 | 2025 |
| REGN | grossProfit | 2019 | 2025 |
| RGLD | shortTermDebt | 2011 | 2025 |
| RIG | shareRepurchase | 2010 | 2025 |
| RIG | receivables | 2017 | 2025 |
| RIG | goodwill | 2013 | 2025 |
| RPD | shareRepurchase | 2014 | 2025 |
| RPD | shortTermDebt | 2014 | 2025 |
| RPD | longTermDebt | 2014 | 2025 |
| RTX | costOfRevenue | 2017 | 2025 |
| RTX | grossProfit | 2017 | 2025 |
| SCHW | depreciation | 2023 | 2025 |
| SCHW | receivables | 2018 | 2025 |
| SGOL | ocf | 2013 | 2025 |
| SGOL | shareRepurchase | 2013 | 2025 |
| SGOL | cash | 2013 | 2025 |
| SHEL | ppe | 2022 | 2025 |
| SIRI | costOfRevenue | 2017 | 2025 |
| SIRI | inventory | 2020 | 2025 |
| SIVR | ocf | 2013 | 2025 |
| SIVR | shareRepurchase | 2013 | 2025 |
| SIVR | cash | 2013 | 2025 |
| SPGI | inventory | 2011 | 2025 |
| STM | capex | 2010 | 2025 |
| STT | depreciation | 2018 | 2025 |
| STT | shortTermDebt | 2011 | 2025 |
| STT | longTermDebt | 2015 | 2025 |
| STX | intangibles | 2023 | 2026 |
| STZ | receivables | 2013 | 2026 |
| SVM | shortTermDebt | 2019 | 2025 |
| SVM | sga | 2024 | 2025 |
| SYK | shareRepurchase | 2021 | 2025 |
| T | costOfRevenue | 2014 | 2025 |
| T | grossProfit | 2014 | 2025 |
| T | liabilities | 2015 | 2025 |
| T | inventory | 2020 | 2025 |
| T | ppe | 2019 | 2025 |
| TASK | dividendsPaid | 2023 | 2025 |
| TBBK | costOfRevenue | 2019 | 2025 |
| TBBK | grossProfit | 2019 | 2025 |
| TBBK | longTermDebt | 2024 | 2025 |
| TEAM | shortTermDebt | 2024 | 2026 |
| TENB | payables | 2019 | 2025 |
| TFPM | depreciation | 2023 | 2025 |
| TMO | costOfRevenue | 2017 | 2025 |
| TMO | grossProfit | 2017 | 2025 |
| TMUS | costOfRevenue | 2017 | 2025 |
| TMUS | grossProfit | 2017 | 2025 |
| TMUS | liabilities | 2012 | 2025 |
| TRGP | dividendsPaid | 2018 | 2025 |
| TROW | grossProfit | 2011 | 2025 |
| TROW | depreciation | 2018 | 2025 |
| TSLA | ppe | 2024 | 2025 |
| TSM | shortTermDebt | 2021 | 2024 |
| TTE | costOfRevenue | 2019 | 2025 |
| TTE | grossProfit | 2019 | 2025 |
| TTE | operatingIncome | 2022 | 2025 |
| TWLO | ppe | 2019 | 2025 |
| TXN | intangibles | 2014 | 2025 |
| UBER | ppe | 2023 | 2025 |
| UNP | ppe | 2023 | 2025 |
| URI | ppe | 2019 | 2025 |
| VICI | operatingIncome | 2020 | 2025 |
| VITL | shareRepurchase | 2019 | 2025 |
| VITL | shortTermDebt | 2019 | 2025 |
| VITL | longTermDebt | 2019 | 2025 |
| VRSN | epsDiluted | 2022 | 2025 |
| VRSN | epsBasic | 2022 | 2025 |
| VRSN | longTermDebt | 2013 | 2025 |
| VRSN | payables | 2011 | 2025 |
| VRSN | intangibles | 2012 | 2025 |
| VST | inventory | 2024 | 2025 |
| VZ | costOfRevenue | 2017 | 2025 |
| VZ | grossProfit | 2017 | 2025 |
| VZ | capex | 2018 | 2025 |
| VZ | shareRepurchase | 2017 | 2025 |
| VZ | receivables | 2021 | 2025 |
| WDC | intangibles | 2024 | 2026 |
| WFC | ppe | 2019 | 2025 |
| WIX | capex | 2020 | 2025 |
| WLDN | intangibles | 2022 | 2025 |
| WLDN | ppe | 2021 | 2025 |
| WMB | costOfRevenue | 2017 | 2025 |
| WMB | grossProfit | 2017 | 2025 |
| WMB | intangibles | 2015 | 2025 |
| WPM | inventory | 2024 | 2025 |
| XOM | inventory | 2011 | 2025 |
| XYZ | shortTermDebt | 2021 | 2025 |
| XYZ | longTermDebt | 2022 | 2025 |
| YELP | longTermDebt | 2016 | 2025 |
| ZM | intangibles | 2021 | 2026 |

## Aliases in use

| Ticker | Row | Concept | Kind | Periods |
|---|---|---|---|---|
| ABBV | receivables | AccountsAndOtherReceivablesNetCurrent | proven | 5 |
| ADI | shortTermDebt | UnsecuredDebtCurrent | proven | 9 |
| ADP | costOfRevenue | CostOfServices | proven | 9 |
| AEM | revenue | RevenueMineralSales | listed | 4 |
| AEM | operatingIncome | SegmentReportingInformationOperatingIncomeLoss | proven | 1 |
| AMZN | ppe | PropertyPlantAndEquipmentAndFinanceLeaseRightOfUseAssetAfterAccumulatedDepreciationAndAmortization | proven | 4 |
| ARCC | revenue | GrossInvestmentIncomeOperating | listed | 6 |
| ARM | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 1 |
| ASM | longTermDebt | NoncurrentPortionOfOtherNoncurrentBorrowings | proven | 2 |
| ASML | dividendsPaid | DividendsCommonStockCash | proven | 7 |
| ASML | shareRepurchase | TreasuryStockValueAcquiredCostMethod | proven | 1 |
| AU | revenue | RevenueFromContractsWithCustomers | listed | 5 |
| AU | capex | AdditionsToNoncurrentAssets | proven | 5 |
| AXP | operatingIncome | IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments | proven | 11 |
| BAC | dividendsPaid | PaymentsOfOrdinaryDividends | proven | 12 |
| BAC | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 6 |
| BAC | intangibles | FiniteLivedIntangibleAssetsNet | proven | 6 |
| BE | ppe | PropertyPlantAndEquipmentAndFinanceLeaseRightOfUseAssetAfterAccumulatedDepreciationAndAmortization | proven | 5 |
| BEN | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 5 |
| BLK | dividendsPaid | DividendsCash | proven | 1 |
| BX | dividendsPaid | PaymentsOfCapitalDistribution | proven | 7 |
| BX | equity | PartnersCapitalIncludingPortionAttributableToNoncontrollingInterest | proven | 4 |
| C | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 7 |
| CDNS | rnd | ResearchAndDevelopmentExpenseSoftwareExcludingAcquiredInProcessCost | proven | 18 |
| CHCI | revenue | RealEstateRevenueNet | listed | 7 |
| CHCI | capex | PaymentsForProceedsFromProductiveAssets | proven | 7 |
| CHCI | shareRepurchase | StockRepurchasedDuringPeriodValue | proven | 1 |
| COP | costOfRevenue | CostOfPurchasedOilAndGas | proven | 9 |
| CPRT | costOfRevenue | CostDirectMaterial | proven | 7 |
| CPRT | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 7 |
| CRVL | revenue | SalesRevenueServicesNet | proven | 7 |
| CVLT | intangibles | FiniteLivedIntangibleAssetsNet | proven | 1 |
| CVX | costOfRevenue | CostOfPurchasedOilAndGas | proven | 9 |
| CVX | ppe | PropertyPlantAndEquipmentAndFinanceLeaseRightOfUseAssetAfterAccumulatedDepreciationAndAmortization | proven | 5 |
| DBA | operatingIncome | InvestmentIncomeNet | proven | 5 |
| DBA | epsBasic | InvestmentCompanyInvestmentIncomeLossFromOperationsPerShare | proven | 9 |
| DBA | cash | Cash | proven | 7 |
| DOCS | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 1 |
| DVA | revenue | HealthCareOrganizationRevenue | proven | 6 |
| ELMD | cash | Cash | proven | 4 |
| ENSG | revenue | SalesRevenueServicesNet | proven | 7 |
| ENSG | costOfRevenue | CostOfServices | proven | 2 |
| ESQ | cash | CashCashEquivalentsAndFederalFundsSold | proven | 1 |
| EXEL | sga | GeneralAndAdministrativeExpense | proven | 2 |
| FCX | revenue | RevenueMineralSales | listed | 3 |
| FCX | capex | AdditionsToNoncurrentAssets | proven | 2 |
| FDS | costOfRevenue | CostOfServices | proven | 7 |
| FNV | revenue | RevenueFromContractsWithCustomers | listed | 8 |
| GE | payables | AccountsPayableAndOtherAccruedLiabilitiesCurrent | proven | 3 |
| GFI | depreciation | CostOfGoodsSoldDepreciationDepletionAndAmortization | proven | 4 |
| GILD | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 3 |
| GILD | longTermDebt | SeniorLongTermNotes | proven | 2 |
| GOLD | netIncome | IncomeLossFromContinuingOperationsIncludingPortionAttributableToNoncontrollingInterest | proven | 3 |
| GOLD | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 8 |
| GOOG | ppe | PropertyPlantAndEquipmentAndFinanceLeaseRightOfUseAssetAfterAccumulatedDepreciationAndAmortization | proven | 1 |
| GOOGL | ppe | PropertyPlantAndEquipmentAndFinanceLeaseRightOfUseAssetAfterAccumulatedDepreciationAndAmortization | proven | 1 |
| HBAN | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 7 |
| HD | ppe | PropertyPlantAndEquipmentAndFinanceLeaseRightOfUseAssetAfterAccumulatedDepreciationAndAmortization | proven | 1 |
| HEI | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 3 |
| HEI | receivables | ReceivablesNetCurrent | proven | 17 |
| HL | revenue | SegmentReportingInformationRevenue | proven | 2 |
| HOOD | capex | PaymentsToAcquireOtherProductiveAssets | proven | 3 |
| HSY | dividendsPaid | PaymentsOfOrdinaryDividends | proven | 4 |
| HSY | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 7 |
| HSY | ppe | PropertyPlantAndEquipmentAndFinanceLeaseRightOfUseAssetAfterAccumulatedDepreciationAndAmortization | proven | 5 |
| IDCC | sga | GeneralAndAdministrativeExpense | proven | 4 |
| IDR | revenue | RevenueNotFromContractWithCustomer | proven | 2 |
| IDR | costOfRevenue | CostsAndExpenses | proven | 2 |
| IDR | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 2 |
| IESC | costOfRevenue | CostOfServices | proven | 8 |
| INCY | capex | PaymentsToAcquireOtherProductiveAssets | proven | 3 |
| INTU | longTermDebt | SeniorLongTermNotes | proven | 3 |
| ITIC | intangibles | FiniteLivedIntangibleAssetsNet | proven | 11 |
| JNJ | operatingIncome | SegmentReportingInformationOperatingIncomeLoss | proven | 1 |
| JPM | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 7 |
| KEY | shortTermDebt | ShortTermBankLoansAndNotesPayable | proven | 12 |
| KGC | revenue | RevenueFromContractsWithCustomers | listed | 9 |
| KLAC | longTermDebt | UnsecuredLongTermDebt | proven | 4 |
| KMB | payables | AccountsPayableTradeCurrent | proven | 5 |
| KMI | costOfRevenue | CostOfGoodsAndServiceExcludingDepreciationDepletionAndAmortization | proven | 3 |
| KNSL | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 4 |
| KR | costOfRevenue | CostOfGoodsSoldExcludingDepreciationDepletionAndAmortization | proven | 1 |
| KRYS | sga | GeneralAndAdministrativeExpense | proven | 6 |
| LIF | longTermDebt | ConvertibleDebt | proven | 2 |
| LIF | intangibles | FiniteLivedIntangibleAssetsNet | proven | 2 |
| LMT | inventory | InventoryNetOfAllowancesCustomerAdvancesAndProgressBillings | proven | 5 |
| LOW | ppe | PropertyPlantAndEquipmentAndFinanceLeaseRightOfUseAssetAfterAccumulatedDepreciationAndAmortization | proven | 3 |
| LPX | receivables | ReceivablesNetCurrent | proven | 16 |
| LQDT | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 8 |
| LRN | costOfRevenue | CostOfServices | proven | 7 |
| M | inventory | InventoryFinishedGoods | proven | 8 |
| MAIN | revenue | GrossInvestmentIncomeOperating | listed | 6 |
| MAIN | epsDiluted | InvestmentCompanyInvestmentIncomeLossPerShare | proven | 7 |
| MAIN | epsBasic | InvestmentCompanyInvestmentIncomeLossPerShare | proven | 7 |
| MAIN | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 1 |
| MC | revenue | InvestmentBankingRevenue | listed | 14 |
| MCD | costOfRevenue | FranchiseCosts | proven | 12 |
| MLI | costOfRevenue | CostOfGoodsAndServiceExcludingDepreciationDepletionAndAmortization | proven | 5 |
| MLI | intangibles | FiniteLivedIntangibleAssetsNet | proven | 1 |
| MRVL | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 1 |
| MSCI | costOfRevenue | CostOfGoodsAndServiceExcludingDepreciationDepletionAndAmortization | proven | 5 |
| MSCI | intangibles | FiniteLivedIntangibleAssetsNet | proven | 12 |
| MU | intangibles | FiniteLivedIntangibleAssetsNet | proven | 5 |
| NEE | revenue | RegulatedAndUnregulatedOperatingRevenue | listed | 13 |
| NEM | revenue | RevenueMineralSales | listed | 5 |
| NEM | ppe | PropertyPlantAndEquipmentAndFinanceLeaseRightOfUseAssetAfterAccumulatedDepreciationAndAmortization | proven | 6 |
| NOW | longTermDebt | ConvertibleLongTermNotesPayable | proven | 13 |
| NOW | receivables | ReceivablesNetCurrent | proven | 1 |
| NRIM | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 7 |
| NTRS | longTermDebt | OtherLongTermDebt | proven | 6 |
| NXPI | intangibles | FiniteLivedIntangibleAssetsGross | proven | 11 |
| O | revenue | RealEstateRevenueNet | listed | 4 |
| O | cash | CashEquivalentsAtCarryingValue | proven | 8 |
| OLED | inventory | InventoryFinishedGoods | proven | 3 |
| OXY | dividendsPaid | PaymentsOfOrdinaryDividends | proven | 3 |
| OXY | ppe | PropertyPlantAndEquipmentAndFinanceLeaseRightOfUseAssetAfterAccumulatedDepreciationAndAmortization | proven | 6 |
| PAGS | epsDiluted | DilutedEarningsLossPerShareFromContinuingOperations | proven | 5 |
| PAGS | epsBasic | BasicEarningsLossPerShareFromContinuingOperations | proven | 5 |
| PAGS | shortTermDebt | Borrowings | proven | 2 |
| PEGA | intangibles | FiniteLivedIntangibleAssetsNet | proven | 12 |
| PG | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 7 |
| PLD | revenue | RealEstateRevenueNet | listed | 7 |
| POOL | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 7 |
| POOL | inventory | InventoryFinishedGoods | proven | 3 |
| POWL | revenue | ContractsRevenue | proven | 1 |
| POWL | costOfRevenue | ContractRevenueCost | proven | 7 |
| POWL | shareRepurchase | TreasuryStockValueAcquiredCostMethod | proven | 1 |
| POWL | intangibles | FiniteLivedIntangibleAssetsNet | proven | 6 |
| PWR | revenue | SalesRevenueServicesNet | proven | 9 |
| PWR | costOfRevenue | CostOfServices | proven | 9 |
| QCOM | dividendsPaid | PaymentsOfOrdinaryDividends | proven | 13 |
| REGN | ppe | PropertyPlantAndEquipmentAndFinanceLeaseRightOfUseAssetAfterAccumulatedDepreciationAndAmortization | proven | 7 |
| RF | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 7 |
| RGLD | shortTermDebt | LoansPayableToBankCurrent | proven | 1 |
| RIG | depreciation | CostOfServicesDepreciationAndAmortization | proven | 2 |
| RMBS | costOfRevenue | ContractRevenueCost | proven | 1 |
| RMBS | epsDiluted | EarningsPerShareDilutedUndistributed | proven | 1 |
| RMBS | epsBasic | EarningsPerShareBasicUndistributed | proven | 1 |
| RPD | cash | Cash | proven | 1 |
| RTX | capex | PaymentsForProceedsFromProductiveAssets | proven | 1 |
| RTX | receivables | ReceivablesNetCurrent | proven | 11 |
| SBUX | costOfRevenue | ProductionAndDistributionCosts | proven | 7 |
| SBUX | cash | CashAndCashEquivalentsFairValueDisclosure | proven | 2 |
| SBUX | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 3 |
| SCHW | ppe | PropertyPlantAndEquipmentAndFinanceLeaseRightOfUseAssetAfterAccumulatedDepreciationAndAmortization | proven | 5 |
| SGOL | grossProfit | GainLossOnSaleOfTrustAssetsToPayExpenses | proven | 12 |
| SHEL | depreciation | AdjustmentsForDepreciationAndAmortisationExpense | proven | 7 |
| SIRI | dividendsPaid | DividendsCommonStockCash | proven | 2 |
| SIRI | dividendsPaid | PaymentsOfOrdinaryDividends | proven | 2 |
| SIVR | grossProfit | GainLossOnSaleOfTrustAssetsToPayExpenses | proven | 12 |
| SNDK | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 1 |
| SPG | capex | PaymentsForProceedsFromProductiveAssets | proven | 7 |
| STT | intangibles | FiniteLivedIntangibleAssetsNet | proven | 13 |
| STT | ppe | PropertyPlantAndEquipmentAndFinanceLeaseRightOfUseAssetAfterAccumulatedDepreciationAndAmortization | proven | 3 |
| STZ | ppe | PropertyPlantAndEquipmentAndFinanceLeaseRightOfUseAssetAfterAccumulatedDepreciationAndAmortization | proven | 5 |
| SYY | costOfRevenue | CostOfGoodsSoldExcludingDepreciationDepletionAndAmortization | proven | 6 |
| SYY | inventory | InventoryFinishedGoodsNetOfReserves | proven | 15 |
| TASK | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 1 |
| TEAM | revenue | RevenueFromContractsWithCustomers | listed | 2 |
| TEAM | receivables | TradeReceivables | proven | 3 |
| TENB | ppe | PropertyPlantAndEquipmentAndFinanceLeaseRightOfUseAssetAfterAccumulatedDepreciationAndAmortization | proven | 4 |
| TRGP | revenue | GasGatheringTransportationMarketingAndProcessingRevenue | proven | 2 |
| TRGP | revenue | RevenueMineralSales | listed | 5 |
| TRGP | costOfRevenue | CostOfPurchasedOilAndGas | proven | 7 |
| TRGP | dividendsPaid | PaymentsOfOrdinaryDividends | proven | 3 |
| TRGP | shortTermDebt | LongTermDebtMaturitiesRepaymentsOfPrincipalInNextTwelveMonths | proven | 7 |
| TRGP | intangibles | FiniteLivedIntangibleAssetsNet | proven | 12 |
| TROW | depreciation | DepreciationNonproduction | proven | 12 |
| TSLA | epsDiluted | IncomeLossFromContinuingOperationsPerBasicAndDilutedShare | proven | 3 |
| TSLA | epsBasic | IncomeLossFromContinuingOperationsPerBasicAndDilutedShare | proven | 3 |
| TTD | revenue | SalesRevenueServicesNet | proven | 2 |
| TTD | costOfRevenue | CostOfServices | proven | 2 |
| TTE | revenue | RevenueFromContractsWithCustomers | listed | 8 |
| TTE | ppe | PropertyPlantAndEquipmentIncludingRightofuseAssets | proven | 3 |
| TWLO | capex | PaymentsToAcquireOtherProductiveAssets | proven | 4 |
| URI | capex | SegmentExpenditureAdditionToLongLivedAssets | proven | 1 |
| URI | intangibles | FiniteLivedIntangibleAssetsNet | proven | 12 |
| VITL | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalentsIncludingDisposalGroupAndDiscontinuedOperations | proven | 1 |
| VRTX | intangibles | OtherIndefiniteLivedIntangibleAssets | proven | 9 |
| VRTX | ppe | NoncurrentAssets | proven | 7 |
| WMB | costOfRevenue | CostOfPurchasedOilAndGas | proven | 5 |
| WMB | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 3 |
| WMB | sga | GeneralAndAdministrativeExpense | proven | 1 |
| YELP | costOfRevenue | CostOfGoodsAndServiceExcludingDepreciationDepletionAndAmortization | proven | 3 |
| ZETA | cash | CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents | proven | 1 |

## Odd columns

| Ticker | Labels that are not a year |
|---|---|
| DPZ | 2022-12-31, 2023-01-01 |
| EXEL | 2015-12-31, 2016-01-01, 2016-12-30, 2016-12-31 |
| GS | 2008-11-28, 2008-11-30 |
| POWL | 2015-12-31 |
| RF | 2014-03-31 |
| RGLD | 2021-06-30, 2021-12-31 |
