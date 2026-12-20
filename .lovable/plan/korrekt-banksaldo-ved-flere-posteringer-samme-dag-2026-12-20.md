# Korrekt banksaldo ved flere posteringer samme dag

## Bekræftet problem

Banksaldoen på Overblik vælges efter dato, oprettelsestid og et tilfældigt id. Importen gemmer ikke rækkefølgen fra kontoudtoget. Flere posteringer i samme import kan derfor have samme dato og oprettelsestid, uden at appen kan vælge den sidste postering korrekt.

De gemte posteringer fra 9. november og 20. oktober 2026 har netop sådanne sammenfald. Den nuværende seneste dato, 8. december 2026, har kun én postering, så den nuværende saldo på 29.147,68 kr. er ikke berørt af denne fejl.

Den oprindelige uploadede bankfil viser nyeste postering først, også inden for samme dato. Det kan ikke aflæses af posteringernes tilfældige id'er.

## Resultat

“Saldo i banken” skal vise saldoen efter den sidste postering på kontoudtogets seneste dato. Appen må ikke gætte, hvis gamle posteringers rækkefølge ikke kan fastslås, og må ikke bruge en ældre saldo eller vise nul som erstatning.

## Arbejde i rækkefølge

1. Gem rækkefølge og importoplysninger sammen med bankposteringerne. Bevar eksisterende beløb, kategorier og posteringer.
2. Opdater importen, så rækkefølgen følger kontoudtoget frem for oprettelsestid eller id. Normaliser filer med ældste postering først, når datoer og løbende saldi entydigt fastslår retningen. Afvis tvetydige filer med en forståelig besked frem for at gætte.
3. Lad genimport opdatere rækkefølge uden at oprette dubletter eller overskrive kategorier, som brugeren allerede har valgt. Gem posteringer og rækkefølge samlet, så en fejlet import ikke efterlader en delvis rettelse.
4. Genskab rækkefølgen for gamle posteringer, hvor den oprindelige uploadede bankfil matcher dem entydigt. Efterlad resten uden gættet rækkefølge.
5. Opdater saldoens læsning og kontoudtogets sortering til samme rækkefølge. En enkelt postering på seneste dato kan stadig bruges uden importoplysninger. Hvis flere gamle posteringer gør slutsaldoen usikker, vis “—” og en besked om at genimportere kontoudtoget.
6. Test og afprøv i appen; registrer først overvågningsfundet som rettet efter vellykket kontrol.

## Kontrol

- Flere posteringer på seneste dato med samme oprettelsestid og id'er i forkert rækkefølge giver korrekt slutsaldo.
- Kontoudtog i begge dateretninger giver samme resultat; tvetydig retning bliver ikke gættet.
- Genimport bevarer kategorier og antal posteringer, men opdaterer rækkefølgen.
- En nyere dato vinder over en senere import af ældre posteringer.
- Nul er en gyldig saldo; manglende saldo erstattes ikke med en ældre saldo.
- Gamle, uafklarede samme-dags posteringer giver en tydelig besked, ikke et tilfældigt beløb.
- Overblik og genindlæsning afprøves som indlogget bruger. Testdata oprettes og slettes uden ændringer i brugerens egne posteringer.

## Tekniske detaljer

- Tilføj nullable import- og rækkefølgefelter på `public.bank_transactions` med en additiv migration. Indekser saldoens sortering.
- Genbrug den eksisterende CSV-parser i `src/lib/bank-csv.ts`; hold bestemmelse af rækkefølge adskilt og testbar.
- Bevar dubletnøglen og brugerens kategorisering. Brug en atomisk, caller-scoped import med eksisterende adgangsregler; ingen udvidelse af adgang.
- Opdater `src/lib/bank-balance.server.ts` og den delte bankimport/-liste i `src/lib/bank.functions.ts`. Saldoens læsning skal stadig være uafhængig af rapporternes og listens sideinddeling.
- Vis usikker rækkefølge særskilt fra manglende saldo i `src/routes/_authenticated/overblik.tsx`.
- Udvid de eksisterende banktests med faktiske samme-dags scenarier, ikke kun en kontrol af sorteringsparametre.

## Afgrænsning

Ingen ændring af økonomikategorier, budget, prognose, bogføring eller Dinero-forbindelsen. Kun valg af banksaldo og den importorden, som valget afhænger af.
