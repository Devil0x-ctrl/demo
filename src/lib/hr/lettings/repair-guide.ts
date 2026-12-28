export interface RepairProblem {
  id: string;
  title: string;
  priority: "emergency" | "urgent" | "routine";
  /** Safe things a tenant can try first. */
  tips?: string[];
  /** Shown in red, above everything else. */
  danger?: string;
}

export interface RepairArea {
  kind: string;
  title: string;
  problems: RepairProblem[];
}

const GAS =
  "Call the National Gas Emergency Service now on 0800 111 999. Open windows, do not use switches or flames, and leave the home.";

/** What tenants choose from. Nothing here asks them to open an appliance or touch wiring. */
export const REPAIR_GUIDE: RepairArea[] = [
  {
    kind: "heating",
    title: "Heating or hot water",
    problems: [
      { id: "gas", title: "I can smell gas", priority: "emergency", danger: GAS },
      {
        id: "co",
        title: "The carbon monoxide alarm is sounding",
        priority: "emergency",
        danger: `Go outside straight away. If anyone feels ill, call 999. ${GAS}`,
      },
      {
        id: "none",
        title: "No heating or hot water",
        priority: "urgent",
        tips: [
          "Check that the boiler has power and the timer and room thermostat are switched on and turned up.",
          "Look at the pressure dial. Most boilers need between 1 and 1.5 bar when cold. The manual shows how to top it up.",
          "If you have a prepayment meter, check that it has credit.",
          "Press the reset button once. If the boiler locks out again, stop and report it.",
        ],
      },
      {
        id: "radiator",
        title: "One radiator is cold",
        priority: "routine",
        tips: [
          "Check the valve on the radiator is open.",
          "If only the top is cold, it may need air letting out with a radiator key.",
        ],
      },
      { id: "boiler_leak", title: "The boiler is leaking or noisy", priority: "urgent" },
    ],
  },
  {
    kind: "plumbing",
    title: "Leak, tap or toilet",
    problems: [
      {
        id: "burst",
        title: "Water is pouring out",
        priority: "emergency",
        danger:
          "Turn off the water at the stop tap, often under the kitchen sink. If water is near lights or sockets, stay away and switch off the power only if you can reach it safely.",
      },
      {
        id: "drip",
        title: "A small leak or dripping tap",
        priority: "routine",
        tips: ["Put a bowl underneath and check it is not getting worse."],
      },
      {
        id: "toilet",
        title: "The toilet is blocked or will not flush",
        priority: "urgent",
        tips: ["Try a plunger.", "Do not keep flushing, because it can overflow."],
      },
      {
        id: "drain",
        title: "A sink, bath or shower drains slowly",
        priority: "routine",
        tips: ["Clear hair and food from the plughole.", "Use a plunger with a little water in the sink."],
      },
      {
        id: "no_water",
        title: "No water at all",
        priority: "urgent",
        tips: ["Ask a neighbour. If theirs is off too, call your water company."],
      },
    ],
  },
  {
    kind: "electrical",
    title: "Electrics or lights",
    problems: [
      {
        id: "sparks",
        title: "Sparks, burning smell or a shock",
        priority: "emergency",
        danger:
          "Do not touch it. If there is fire or someone is hurt, call 999. Switch off the power at the fuse box only if it is safe to reach.",
      },
      {
        id: "no_power",
        title: "No power in the home",
        priority: "urgent",
        tips: [
          "Check if the street or your neighbours have power. If not, call 105, the free power cut line.",
          "If you have a prepayment meter, check that it has credit.",
          "Look for a switch that has flipped down in the fuse box. Unplug things, then switch it back up once.",
        ],
      },
      {
        id: "socket",
        title: "A socket or switch does not work",
        priority: "routine",
        tips: ["Try the item in another socket."],
      },
      { id: "light", title: "A light does not work", priority: "routine", tips: ["Try a new bulb of the right type."] },
    ],
  },
  {
    kind: "damp",
    title: "Damp or mould",
    problems: [
      {
        id: "mould",
        title: "Mould on walls or ceilings",
        priority: "urgent",
        tips: [
          "Please report it even if you have cleaned it, because it needs its cause fixing.",
          "Add photos, and say which rooms.",
        ],
      },
      { id: "wet_wall", title: "A wall or ceiling is wet", priority: "urgent" },
      {
        id: "ill",
        title: "Mould or damp is making someone ill",
        priority: "emergency",
        tips: ["Speak to a doctor or call 111 if you are worried about anyone's health."],
      },
    ],
  },
  {
    kind: "appliance",
    title: "Cooker, fridge or washer",
    problems: [
      {
        id: "washer",
        title: "The washing machine",
        priority: "routine",
        tips: ["Check the door is shut, the water tap is on and the filter is clear."],
      },
      {
        id: "fridge",
        title: "The fridge or freezer",
        priority: "urgent",
        tips: ["Check the plug and the temperature setting."],
      },
      {
        id: "cooker",
        title: "The oven or hob",
        priority: "urgent",
        tips: ["Some ovens will not start until the clock is set."],
      },
      { id: "extractor", title: "An extractor fan", priority: "routine" },
    ],
  },
  {
    kind: "security",
    title: "Doors, windows or locks",
    problems: [
      {
        id: "insecure",
        title: "The home cannot be locked",
        priority: "emergency",
        danger: "If someone has broken in, call 101, or 999 if they may still be there.",
      },
      { id: "lock", title: "A lock or key is stiff or broken", priority: "urgent" },
      { id: "window", title: "A window will not close or is broken", priority: "urgent" },
      { id: "door", title: "A door sticks or has dropped", priority: "routine" },
    ],
  },
  {
    kind: "other",
    title: "Something else",
    problems: [
      {
        id: "alarm",
        title: "A smoke alarm does not work",
        priority: "urgent",
        tips: ["Press the test button and try a new battery if it takes one."],
      },
      { id: "pests", title: "Mice, rats or insects", priority: "urgent" },
      { id: "roof", title: "Roof, gutters or outside", priority: "urgent" },
      { id: "other", title: "It is not on this list", priority: "routine" },
    ],
  },
];
