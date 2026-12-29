import { auth, defineMcp } from "@lovable.dev/mcp-js";
import readData from "./tools/read-data";
import getRecord from "./tools/get-record";
import farmOverview from "./tools/farm-overview";
import createTask from "./tools/create-task";
import updateTask from "./tools/update-task";
import completeTask from "./tools/complete-task";
import createMaintenanceTask from "./tools/create-maintenance-task";
import updateMaintenanceTask from "./tools/update-maintenance-task";
import updateBuilding from "./tools/update-building";
import createContact from "./tools/create-contact";
import updateContact from "./tools/update-contact";
import recordStraw from "./tools/record-straw-sale";
import createInvoice from "./tools/create-invoice-draft";
import updateInvoiceDraft from "./tools/update-invoice-draft";
import listDocuments from "./tools/list-documents";
import readDocument from "./tools/read-document";
import createDocument from "./tools/create-document";
import updateDocument from "./tools/update-document";
import listFarmGuides from "./tools/list-farm-guides";
import readFarmGuide from "./tools/read-farm-guide";
import createFarmGuide from "./tools/create-farm-guide";
import updateFarmGuide from "./tools/update-farm-guide";
import updateBudgetScenario from "./tools/update-budget-scenario";
import createBudgetLine from "./tools/create-budget-line";
import updateBudgetLine from "./tools/update-budget-line";
import createBudgetLoan from "./tools/create-budget-loan";
import updateBudgetLoan from "./tools/update-budget-loan";

import financeOverview from "./tools/finance-overview";
import createContract from "./tools/create-contract";
import updateContract from "./tools/update-contract";
import createForestParcel from "./tools/create-forest-parcel";
import updateForestParcel from "./tools/update-forest-parcel";
import createForestActivity from "./tools/create-forest-activity";
import updateForestActivity from "./tools/update-forest-activity";
import readFirewoodPhoto from "./tools/read-firewood-photo";
import createFirewoodStack from "./tools/create-firewood-stack";
import updateFirewoodStack from "./tools/update-firewood-stack";

const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";

export default defineMcp({
  name: "eriksminde-farm-hub",
  title: "Eriksminde Farm Hub",
  version: "0.11.0",
  instructions:
    "Værktøjer til Eriksmindes gårdstyring: hent gårdoverblik; læs, opret og ret aftaler i contracts (jord, bygninger og jagt samles her; udeladte felter bevares ved rettelser, null fjerner valgfrie oplysninger; aftaler ændrer ikke automatisk budget eller fakturaer; de gamle aftaletabeller bruges ikke længere); læs marker, matrikler, bygninger, budget, lån, halm, opgaver og kontakter; opret og opdatér opgaver, vedligehold, bygninger, kontakter, halmbevægelser og fakturakladder; ret budgetter og opret og ret budgetlinjer og lån (kan ikke slettes); opret og ret skovparceller og skovaktiviteter (field_id kobler en skovparcel til en mark med use_type skov; marker af typen skov får automatisk en skovparcel); søg, læs, opret og opdatér dokumenter i dokumentbiblioteket; søg, læs, opret og ret vejledninger i Vidensbanken med instruktionstekst og valgfrit foto eller video. Videoer transskriberes ikke automatisk. Læs brændestabler og deres billeder med 10-minutters downloadlink; opret og ret stabler (udeladte felter og billeder bevares). Hent økonomioverblik med budget, faktisk, difference, prognose og likviditet regnet som på appens økonomisider, og læs kontoudtogets posteringer. Der findes ingen sletteværktøjer. Beløb er i DKK.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [
    readFirewoodPhoto,
    createFirewoodStack,
    updateFirewoodStack,
    createContract,
    updateContract,
    farmOverview,
    financeOverview,
    readData,
    getRecord,
    createTask,
    updateTask,
    completeTask,
    createMaintenanceTask,
    updateMaintenanceTask,
    updateBuilding,
    createContact,
    updateContact,
    recordStraw,
    createInvoice,
    updateInvoiceDraft,
    listDocuments,
    readDocument,
    createDocument,
    updateDocument,
    listFarmGuides,
    readFarmGuide,
    createFarmGuide,
    updateFarmGuide,
    updateBudgetScenario,
    createBudgetLine,
    updateBudgetLine,
    createBudgetLoan,
    updateBudgetLoan,
    createForestParcel,
    updateForestParcel,
    createForestActivity,
    updateForestActivity,
  ],
});
