# -*- coding: utf-8 -*-
"""Prateleira UCITS da Avenue, extraída do PDF oficial (avenue.us/assets/pdf/Lista_UCITS_ETFs.pdf).
Formato: TICKER|Nome curto|Categoria. Nomes abreviados para caber na coluna do app."""

RAW = """
XFFE|Xtrackers II USD Cash Swap|RF curto prazo
IB01|iShares $ Treasury 0-1a Acc|RF Tesouro EUA
IBTA|iShares $ Treasury 1-3a Acc|RF Tesouro EUA
CBU7|iShares iBoxx $ 3-7a|RF Tesouro EUA
VDST|Vanguard US Treasury 0-1a|RF Tesouro EUA
U03A|iShares Treasury 0-3 meses|RF Tesouro EUA
DTLA|iShares $ Treasury 20+a|RF Tesouro EUA
IDTP|iShares $ TIPS Acc|RF Tesouro EUA
CBU0|iShares $ Treasury 7-10a Acc|RF Tesouro EUA
IMBA|iShares US Mortgage Backed|RF Tesouro EUA
VDTA|Vanguard USD Treasury Bond Acc|RF Tesouro EUA
BB3M|JPM BetaBuilders US Treasury 0-3m|RF Tesouro EUA
TIPA|Amundi US TIPS Inflation-Linked|RF Tesouro EUA
XG7U|Xtrackers II Global Inflation-Linked|RF Tesouro EUA
BBTR|JPM BetaBuilders US Treasury Bond|RF Tesouro EUA
VLDS|Vanguard US Treasury 7-10a Acc|RF Tesouro EUA
VITS|Vanguard US Treasury 3-7a Acc|RF Tesouro EUA
XTIP|Xtrackers II TIPS US|RF Tesouro EUA
LQDA|iShares $ Corp Bond|RF Grau de investimento EUA
SDIA|iShares $ Short Duration Corp|RF Grau de investimento EUA
VAGU|Vanguard Global Aggregate Hedged|RF Grau de investimento EUA
IUAA|iShares US Aggregate Bond|RF Grau de investimento EUA
FLOA|iShares $ Floating Rate Acc|RF Grau de investimento EUA
VDPA|Vanguard USD Corporate Bond Acc|RF Grau de investimento EUA
VDCA|Vanguard USD Corp 1-3a Acc|RF Grau de investimento EUA
ERNA|iShares $ Ultrashort Bond|RF Grau de investimento EUA
D28A|iShares iBonds Dez 2028 $ Corp|RF Grau de investimento EUA
ID29|iShares iBonds Dez 2029 $ Corp|RF Grau de investimento EUA
JRUB|JPM USD Corp Bond Research Enhanced|RF Grau de investimento EUA
HYGU|iShares Euro High Yield Corp|RF High yield desenvolvidos
AGGU|iShares Core Global Aggregate Hedged|RF Global
CRPA|iShares Global Corp Bond|RF Global
HYLA|iShares Global High Yield Corp Acc|RF Global
V3GU|Vanguard ESG Global Corporate Bond|RF Global
WIAU|iShares Fallen Angels High Yield|RF Global
JGHY|JPM Global High Yield Multi-Factor|RF Global
VGGU|Vanguard Global Government Hedged|RF Global
IHYA|iShares $ High Yield Corp Acc|RF High yield EUA
SDHA|iShares $ Short Duration High Yield|RF High yield EUA
STYC|PIMCO Short-Term High Yield Corp|RF High yield EUA
JPHY|JPM USD High Yield Bond Active|RF High yield EUA
JPEA|iShares J.P. Morgan $ EM Bond|RF Emergentes
EMGA|iShares JPM EM Local Govt Bond|RF Emergentes
EMCA|iShares JPM $ EM Corp Bond Acc|RF Emergentes
VDEA|Vanguard USD EM Government Bond Acc|RF Emergentes
CSPX|iShares Core S&P 500 Acc|Ações EUA
VUAA|Vanguard S&P 500 Acc|Ações EUA
SPXS|Invesco S&P 500 Acc|Ações EUA
SPYL|SPDR S&P 500 Acc|Ações EUA
CNDX|iShares Nasdaq 100 Acc|Ações EUA
SASU|iShares MSCI USA Screened|Ações EUA
SP5C|Amundi Core S&P 500 Swap Acc|Ações EUA
JREU|JPM US Research Enhanced Equity|Ações EUA
XDEW|Xtrackers S&P 500 Equal Weight Acc|Ações EUA
MXUS|Invesco MSCI USA|Ações EUA
SPLU|PIMCO StocksPLUS US Large Cap|Ações EUA
VNRA|Vanguard FTSE North America Acc|Ações EUA
EWSX|iShares S&P 500 Equal Weight Acc|Ações EUA
SPY4|SPDR S&P 400 US Mid Cap Acc|Ações EUA
CSUS|iShares MSCI USA|Ações EUA
R2US|SPDR Russell 2000 US Small Cap Acc|Ações EUA
JEQA|JPM Nasdaq Equity Premium Income|Ações EUA
IUVL|iShares Edge MSCI USA Value Factor|Ações EUA
IUQA|iShares Edge MSCI USA Quality Factor|Ações EUA
CUSS|iShares MSCI USA Small Cap ESG Acc|Ações EUA
CCAU|iShares MSCI Canada Acc|Ações EUA
SPMV|iShares Edge S&P 500 Min Volatility|Ações EUA
FUSA|Fidelity US Quality Income Acc|Ações EUA
CIND|iShares Dow Jones Industrial Acc|Ações EUA
R1GR|iShares Russell 1000 Growth|Ações EUA
R1VL|iShares Russell 1000 Value|Ações EUA
USSC|SPDR MSCI USA Small Cap Value|Ações EUA
DGRA|WisdomTree US Quality Dividend Growth|Ações EUA
JEIA|JPM US Equity Premium Income|Ações EUA
IUMO|iShares Edge MSCI USA Momentum|Ações EUA
USML|Invesco S&P Smallcap 600 Acc|Ações EUA
V3NA|Vanguard ESG North America All Cap|Ações EUA
DHSA|WisdomTree US Equity Income|Ações EUA
PQVM|Invesco S&P 500 QVM|Ações EUA
JUSE|JPM US Equity Active|Ações EUA
QGRW|WisdomTree US Quality Growth Acc|Ações EUA
MOTU|VanEck Morningstar US Wide Moat|Ações EUA
MEUS|Amundi Core STOXX Europe 600 Acc|Ações Europa
ISFD|iShares Core FTSE 100 Hedged Acc|Ações Europa
XMED|Xtrackers MSCI Euro 1C|Ações Europa
XEOU|Xtrackers MSCI Euro 2C Hedged|Ações Europa
CEU2|Amundi Core MSCI Europe Acc|Ações Europa
VWCG|Vanguard FTSE Developed Europe Acc|Ações Europa
EMUU|iShares MSCI EMU Hedged Acc|Ações Europa
HEDK|WisdomTree Europe Equity Hedged Acc|Ações Europa
IJPA|iShares MSCI Japan Acc|Ações Ásia-Pacífico
CEMA|iShares MSCI EM Asia Acc|Ações Ásia-Pacífico
VJPA|Vanguard FTSE Japan Acc|Ações Ásia-Pacífico
VJPU|Vanguard FTSE Japan Hedged Acc|Ações Ásia-Pacífico
CPXJ|iShares Core MSCI Pacific ex Japan Acc|Ações Ásia-Pacífico
VAPU|Vanguard FTSE Dev Asia Pac ex Japan|Ações Ásia-Pacífico
SAJP|iShares MSCI Japan ESG Screened Acc|Ações Ásia-Pacífico
CJPU|iShares MSCI Japan Acc|Ações Ásia-Pacífico
IJPD|iShares MSCI Japan Hedged Acc|Ações Ásia-Pacífico
V3PA|Vanguard ESG Dev Asia Pacific All Cap|Ações Ásia-Pacífico
EIMI|iShares Core MSCI EM IMI Acc|Ações Emergentes
LEMA|Amundi Core MSCI EM Swap Acc|Ações Emergentes
IEMA|iShares MSCI Emerging Markets Acc|Ações Emergentes
SAEM|iShares MSCI EM IMI Screened Acc|Ações Emergentes
VFEA|Vanguard FTSE Emerging Markets Acc|Ações Emergentes
NDIA|iShares MSCI India Acc|Ações Emergentes
EMXC|Amundi MSCI Emerging ex China Acc|Ações Emergentes
JREM|JPM Global EM Research Enhanced Acc|Ações Emergentes
CNYA|iShares MSCI China A|Ações Emergentes
FLXI|Franklin FTSE India|Ações Emergentes
XCHA|Xtrackers CSI 300 Swap 1C|Ações Emergentes
EMVL|iShares Edge MSCI EM Value Factor Acc|Ações Emergentes
XCS6|Xtrackers MSCI China Acc|Ações Emergentes
FLXC|Franklin FTSE China|Ações Emergentes
EMSD|SPDR MSCI EM Small Cap Acc|Ações Emergentes
EMMV|iShares Edge MSCI EM Min Volatility|Ações Emergentes
AVEM|Avantis Emerging Markets Equity|Ações Emergentes
FLXB|Franklin FTSE Brazil|Ações Emergentes
FEMI|Fidelity EM Quality Income Acc|Ações Emergentes
V3MA|Vanguard ESG Emerging Markets All Cap|Ações Emergentes
EXCN|Franklin FTSE Emerging ex China|Ações Emergentes
IWDA|iShares Core MSCI World Acc|Ações Global
VWRA|Vanguard FTSE All-World Acc|Ações Global
ISAC|iShares MSCI ACWI|Ações Global
SWRD|SPDR MSCI World|Ações Global
ACWD|SPDR MSCI ACWI Unhedged Acc|Ações Global
VHYA|Vanguard FTSE All-World High Dividend Acc|Ações Global
VHVE|Vanguard FTSE Developed World Acc|Ações Global
IMID|SPDR MSCI ACWI IMI Acc|Ações Global
WSML|iShares MSCI World Small Cap Acc|Ações Global
EXUS|Xtrackers MSCI World ex USA 1C|Ações Global
MXWO|Invesco MSCI World|Ações Global
IWVL|iShares Edge MSCI World Value Factor Acc|Ações Global
SAWD|iShares MSCI World Screened|Ações Global
IWQU|iShares Edge MSCI World Quality Factor Acc|Ações Global
IWMO|iShares Edge MSCI World Momentum Acc|Ações Global
FWRA|Invesco FTSE All-World Acc|Ações Global
VALU|Vanguard FTSE Global All-Cap Acc|Ações Global
IQSA|Invesco Global Active ESG Equity Acc|Ações Global
MVOL|iShares Edge MSCI World Min Volatility Acc|Ações Global
BPGU|Nordea BetaPlus Global Sustainable Acc|Ações Global
NUCL|VanEck Uranium and Nuclear Technologies|Ações Global
V3AA|Vanguard ESG Global All Cap Acc|Ações Global
AVGS|Avantis Global Small Cap Value|Ações Global
BPDU|Nordea BetaPlus Global Developed Acc|Ações Global
WDSC|SPDR MSCI World Small Cap Acc|Ações Global
JEGA|JPM Global Equity Premium Income|Ações Global
GGRA|WisdomTree Global Quality Dividend Growth|Ações Global
DDGC|Dimensional Global Core Equity Acc|Ações Global
IGDA|Invesco DJ Islamic Global Developed Acc|Ações Global
IFSW|iShares Edge MSCI World Multifactor|Ações Global
AVGC|Avantis Global Equity|Ações Global
CRUD|WisdomTree WTI Crude Oil|Ações Global
GOAT|VanEck Morningstar Global Wide Moat|Ações Global
VXUA|Vanguard FTSE All-World ex-US|Ações Global
QJUN|First Trust Vest Nasdaq-100 Buffer Junho|Ações Global
GMAY|First Trust Vest US Equity Buffer Maio|Ações Global
VSMU|Vanguard FTSE Global Small-Cap Acc|Ações Global
HYGN|Global X Hydrogen Acc|Ações Global
CAUT|Global X China Electric Vehicle|Ações Global
IUIT|iShares S&P 500 Info Technology Acc|Setorial / temático
XAID|Xtrackers Artificial Intel & Big Data Acc|Setorial / temático
SMH|VanEck Semiconductor|Setorial / temático
DFNS|VanEck Defense|Setorial / temático
XDWT|Xtrackers MSCI World Info Technology 1C|Setorial / temático
EUDF|WisdomTree Europe Defence Acc|Setorial / temático
GDX|VanEck Gold Miners|Setorial / temático
XDWH|Xtrackers MSCI World Health Care|Setorial / temático
USPY|L&G ISE Cyber Security|Setorial / temático
IUHC|iShares S&P 500 Health Care|Setorial / temático
GRDU|First Trust Nasdaq Smart Grid Infra|Setorial / temático
XLKS|Invesco US Technology Sector|Setorial / temático
SEMU|Amundi MSCI Semiconductors Acc|Setorial / temático
IUFS|iShares S&P 500 Financials Acc|Setorial / temático
CIBR|First Trust Nasdaq Cybersecurity|Setorial / temático
XDW0|Xtrackers MSCI World Energy 1C|Setorial / temático
IUES|iShares S&P 500 Energy Acc|Setorial / temático
JEDI|VanEck Space Innovators|Setorial / temático
WTAI|WisdomTree Artificial Intelligence Acc|Setorial / temático
SILV|Global X Silver Miners|Setorial / temático
XDWI|Xtrackers MSCI World Industrials 1C|Setorial / temático
IUUS|iShares S&P 500 Utilities Acc|Setorial / temático
IUCM|iShares S&P 500 Communication Acc|Setorial / temático
BTEC|iShares Nasdaq US Biotechnology|Setorial / temático
COPX|Global X Copper Miners Acc|Setorial / temático
BNKS|iShares S&P US Banks Acc|Setorial / temático
XDWS|Xtrackers MSCI World Consumer Staples 1C|Setorial / temático
REMX|VanEck Rare Earth and Strategic Metals|Setorial / temático
AGED|iShares Ageing Population|Setorial / temático
QNTM|VanEck Quantum Computing|Setorial / temático
RARE|WisdomTree Strategic Metals Miners Acc|Setorial / temático
IUCD|iShares S&P 500 Consumer Discretionary|Setorial / temático
IUIS|iShares S&P 500 Industrials|Setorial / temático
KWEB|KraneShares CSI China Internet|Setorial / temático
IUCS|iShares S&P 500 Consumer Staples|Setorial / temático
RENW|L&G Clean Energy Acc|Setorial / temático
ISAG|iShares Agribusiness|Setorial / temático
SBIO|Invesco Nasdaq Biotech|Setorial / temático
URNU|Global X Uranium|Setorial / temático
DAPP|VanEck Crypto and Blockchain Innovators|Setorial / temático
ARMR|Global X Defence Tech Acc|Setorial / temático
XWTS|Xtrackers MSCI World Comm Services 1C|Setorial / temático
IOGP|iShares Oil & Gas Exploration|Setorial / temático
MLPS|Invesco Morningstar US Energy MLP Acc|Setorial / temático
VPN|Global X Data Center REITs Acc|Setorial / temático
WFIN|SPDR MSCI World Financials Acc|Setorial / temático
URNM|Sprott Uranium Miners Acc|Setorial / temático
WQTM|WisdomTree Quantum Computing|Setorial / temático
OIHV|VanEck Oil Services|Setorial / temático
WPAI|WisdomTree Physical AI e Drones Acc|Setorial / temático
IUMS|iShares S&P 500 Materials Acc|Setorial / temático
XLUS|Invesco Utilities S&P US Select Acc|Setorial / temático
BOTZ|Global X Robotics & AI Acc|Setorial / temático
GNOM|Global X Genomics & Biotechnology|Setorial / temático
MCHT|Invesco MSCI China Technology|Setorial / temático
XRES|Invesco Real Estate S&P US Select Acc|Setorial / temático
KOID|KraneShares Global Humanoid Index|Setorial / temático
ITEK|HAN-GINS Tech Megatrend Equal Weight|Setorial / temático
BKCH|Global X Blockchain Acc|Setorial / temático
GCLE|Invesco Global Clean Energy Acc|Setorial / temático
DRAM|Defiance Memory Acc|Setorial / temático
AIQU|Global X Artificial Intelligence Acc|Setorial / temático
URNJ|Sprott Junior Uranium Miners Acc|Setorial / temático
XLPS|Invesco Consumer Staples S&P US Select|Setorial / temático
DGXU|WisdomTree Global ex-USA Quality Dividend|Setorial / temático
VEGI|VanEck Sustainable Future of Food|Setorial / temático
XGEN|Xtrackers MSCI Genomic Healthcare|Setorial / temático
LYTE|Defiance Photonics Acc|Setorial / temático
CMOD|Invesco Bloomberg Commodity Acc|Commodities
ISLN|iShares Physical Silver Acc|Commodities
ICOM|iShares Diversified Commodity Swap Acc|Commodities
IGLN|iShares Physical Gold|Ouro
SGLD|Invesco Physical Gold|Ouro
IAUP|iShares Gold Producers Acc|Ouro
DPYA|iShares Developed Markets Property Yield|Imobiliário
GLRA|SPDR Dow Jones Global Real Estate|Imobiliário
ROE|Goshawk Global Balanced Acc|Balanceado
EQQQ|Invesco QQQ Nasdaq 100 Acc|Outros
VECU|Vanguard EUR Corporate Bond Hedged|Outros
VGED|Vanguard EUR Eurozone Govt Hedged Acc|Outros
VERE|Vanguard FTSE Dev Europe ex UK Acc|Outros
GILH|Amundi Core UK Government Bond Hedged|Outros
AT1|Invesco AT1 Capital Bond Acc|Outros
BRNT|WisdomTree Brent Crude Oil|Outros
JPSA|JPM USD Ultra-Short Income Acc|Outros
ICLU|Invesco USD AAA CLO Acc|Outros
JAAA|Janus Henderson USD AAA CLO Acc|Outros
COCB|WisdomTree AT1 CoCo Bond|Outros
HLQD|iShares $ Corp Bond Rate Hedged Acc|Outros
TRFN|WisdomTree USD Floating Rate Treasury|Outros
VUDS|Vanguard US Treasury 1-3a Acc|Outros
BBUS|JPM BetaBuilders US Equity|Outros
AIPO|Defiance AI & Power Infrastructure Acc|Outros
EPI|WisdomTree India Earnings Acc|Outros
"""


def entradas():
    vistos = set()
    out = []
    for linha in RAW.strip().splitlines():
        linha = linha.strip()
        if not linha:
            continue
        t, n, k = [x.strip() for x in linha.split("|")]
        if t in vistos:
            continue
        vistos.add(t)
        out.append((t, n, "", k))
    return out


if __name__ == "__main__":
    e = entradas()
    print("ETFs da Avenue:", len(e))
    cats = {}
    for t, n, _, k in e:
        cats[k] = cats.get(k, 0) + 1
    for k, v in sorted(cats.items(), key=lambda x: -x[1]):
        print("  %-28s %d" % (k, v))
