// Sample data for the mockups. Fictional. "Today" is Tuesday, Dec 29, 2026.
// The shapes follow docs/spec.md: deals carry the furthest stage they reached
// (0 New, 1 Qualified, 2 Proposal, 3 Negotiation, 4 Won) for the funnel.

window.DATA = {
  today: "2026-12-29",
  now: "2026-12-29T14:20",

  stages: [
    { key: "new", label: "New", open: true, prob: 10 },
    { key: "qualified", label: "Qualified", open: true, prob: 25 },
    { key: "proposal", label: "Proposal", open: true, prob: 50 },
    { key: "negotiation", label: "Negotiation", open: true, prob: 75 },
    { key: "won", label: "Won", open: false, prob: 100 },
    { key: "lost", label: "Lost", open: false, prob: 0 },
  ],

  // id, name, org, contact, stage, value (whole USD), prob, close, reached
  deals: [
    // New
    d(1, "Warehouse tracking pilot", "Harbor & Pine Logistics", "Maria Santos", "new", 18000, 10, "2027-02-14", 0),
    d(2, "Staff scheduling licence", "Larkspur Health Partners", "Dev Patel", "new", 26500, 10, "2027-02-28", 0),
    d(3, "Site safety audit", "Northgate Construction", "Tom Okafor", "new", 12000, 10, "2027-01-31", 0),
    d(4, "Trade show referral", null, "Ruth Adler", "new", 10500, 10, "2027-03-15", 0),
    // Qualified
    d(5, "Cold chain monitoring", "Maple Row Foods", "Priya Raman", "qualified", 34000, 25, "2027-02-05", 1),
    d(6, "Learning platform renewal", "Calder Valley Academy", "Hannah Wright", "qualified", 41000, 25, "2027-01-22", 1),
    d(7, "Fleet telematics rollout", "Harbor & Pine Logistics", "Carlos Mendes", "qualified", 64000, 25, "2027-02-20", 1),
    d(8, "Store analytics subscription", "Tidewater Retail Group", "Lena Fischer", "qualified", 29000, 25, "2027-01-15", 1),
    // Proposal
    d(9, "Patient intake system", "Larkspur Health Partners", "Aisha Rahman", "proposal", 88000, 50, "2027-01-18", 2),
    d(10, "Plant sensor upgrade", "Ironbridge Manufacturing", "Jonas Berg", "proposal", 72500, 50, "2026-12-18", 2),
    d(11, "Annual support plan", "Bright Ledger Software", "Nora Liu", "proposal", 48000, 60, "2027-01-09", 2),
    d(12, "Contractor portal", "Northgate Construction", null, "proposal", 55000, 50, "2027-02-12", 2),
    // Negotiation
    d(13, "Solar monitoring contract", "Solace Energy Co-op", "Gabriel Torres", "negotiation", 96000, 75, "2026-12-22", 3),
    d(14, "Regional rollout", "Tidewater Retail Group", "Sofia Alvarez", "negotiation", 78000, 75, "2027-01-12", 3),
    d(15, "Distribution software upgrade", "Maple Row Foods", "Ben Carter", "negotiation", 52000, 75, "2026-12-10", 3),
    // Won (close date is the day it was won)
    d(16, "Warehouse scanners", "Harbor & Pine Logistics", "Maria Santos", "won", 38000, 100, "2026-01-23", 4),
    d(17, "Clinic booking portal", "Larkspur Health Partners", "Aisha Rahman", "won", 61000, 100, "2026-03-18", 4),
    d(18, "Safety training package", "Northgate Construction", null, "won", 24500, 100, "2026-05-27", 4),
    d(19, "Curriculum analytics", "Calder Valley Academy", "Hannah Wright", "won", 33000, 100, "2026-07-14", 4),
    d(20, "Billing integration", "Bright Ledger Software", "Nora Liu", "won", 47000, 100, "2026-08-06", 4),
    d(21, "Packaging line sensors", "Ironbridge Manufacturing", "Jonas Berg", "won", 82000, 100, "2026-08-26", 4),
    d(22, "Retail loyalty app", "Tidewater Retail Group", "Lena Fischer", "won", 57500, 100, "2026-09-17", 4),
    d(23, "Grid reporting suite", "Solace Energy Co-op", "Gabriel Torres", "won", 91000, 100, "2026-10-08", 4),
    d(24, "Advisory retainer", "Finch & Alder Advisory", "Owen Mills", "won", 15000, 100, "2026-10-29", 4),
    d(25, "Cold storage controller", "Maple Row Foods", "Priya Raman", "won", 44000, 100, "2026-11-19", 4),
    d(26, "Depot routing system", "Harbor & Pine Logistics", "Carlos Mendes", "won", 69000, 100, "2026-12-11", 4),
    // Lost
    d(27, "Hospital kiosk trial", "Larkspur Health Partners", "Aisha Rahman", "lost", 46000, 0, "2026-06-30", 2),
    d(28, "Site tablets", "Northgate Construction", "Tom Okafor", "lost", 28000, 0, "2026-09-03", 1),
    d(29, "Chain-wide pricing tool", "Tidewater Retail Group", "Sofia Alvarez", "lost", 85000, 0, "2026-11-05", 3),
    d(30, "Seasonal forecasting", null, null, "lost", 14000, 0, "2026-12-02", 0),
  ],

  // Follow-ups not yet done
  followUps: [
    { id: 1, text: "Send revised quote for the plant sensor upgrade", deal: "Plant sensor upgrade", contact: "Jonas Berg", due: "2026-12-21" },
    { id: 2, text: "Call back about the solar contract term", deal: "Solar monitoring contract", contact: "Gabriel Torres", due: "2026-12-24" },
    { id: 3, text: "Confirm the demo date", deal: "Store analytics subscription", contact: "Lena Fischer", due: "2026-12-26" },
    { id: 4, text: "Check the renewal paperwork", deal: "Learning platform renewal", contact: "Hannah Wright", due: "2026-12-28" },
    { id: 5, text: "Email the contract draft", deal: "Regional rollout", contact: "Sofia Alvarez", due: "2026-12-29" },
    { id: 6, text: "Intro call with the new lead", deal: "Trade show referral", contact: "Ruth Adler", due: "2026-12-29" },
    { id: 7, text: "Follow up on the proposal", deal: "Patient intake system", contact: "Aisha Rahman", due: "2027-01-04" },
    { id: 8, text: "Share the case study", deal: "Annual support plan", contact: "Nora Liu", due: "2027-01-06" },
    { id: 9, text: "Quarterly check-in", deal: "Warehouse tracking pilot", contact: "Maria Santos", due: "2027-01-08" },
    { id: 10, text: "Send pricing options", deal: "Cold chain monitoring", contact: "Priya Raman", due: "2027-01-12" },
  ],

  // Latest ten activities, newest first. kind: note, call, email or stage.
  recent: [
    { kind: "stage", title: "Moved from Proposal to Negotiation", text: "", deal: "Regional rollout", contact: "Sofia Alvarez", at: "2026-12-29T12:05" },
    { kind: "call", title: "Call with Gabriel Torres", text: "Went through the monitoring terms. He wants a shorter initial term.", deal: "Solar monitoring contract", contact: "Gabriel Torres", at: "2026-12-29T09:40" },
    { kind: "email", title: "Email to Nora Liu", text: "Sent the revised scope and the support tiers.", deal: "Annual support plan", contact: "Nora Liu", at: "2026-12-28T16:15" },
    { kind: "stage", title: "Moved from Qualified to Proposal", text: "", deal: "Patient intake system", contact: "Aisha Rahman", at: "2026-12-28T11:20" },
    { kind: "note", title: "Note on Cold chain monitoring", text: "Priya's team needs finance sign-off before February.", deal: "Cold chain monitoring", contact: "Priya Raman", at: "2026-12-24T15:30" },
    { kind: "call", title: "Call with Hannah Wright", text: "Renewal terms are fine. She will send the paperwork back after the break.", deal: "Learning platform renewal", contact: "Hannah Wright", at: "2026-12-23T10:10" },
    { kind: "email", title: "Email to Lena Fischer", text: "Sent the recording of the store analytics demo.", deal: "Store analytics subscription", contact: "Lena Fischer", at: "2026-12-22T14:45" },
    { kind: "call", title: "Call with Jonas Berg", text: "He asked for a revised quote that includes the extra sensors.", deal: "Plant sensor upgrade", contact: "Jonas Berg", at: "2026-12-21T09:05" },
    { kind: "note", title: "Note on Warehouse tracking pilot", text: "The pilot would start at the Tacoma depot.", deal: "Warehouse tracking pilot", contact: "Maria Santos", at: "2026-12-18T13:20" },
    { kind: "email", title: "Email to Tom Okafor", text: "Asked for the site list ahead of the safety audit.", deal: "Site safety audit", contact: "Tom Okafor", at: "2026-12-17T16:40" },
  ],
};

function d(id, name, org, contact, stage, value, prob, close, reached) {
  return { id, name, org, contact, stage, value, prob, close, reached };
}
