// Complete 10-assessment catalog used by FitnessTests.jsx and Assessment.jsx.
import { createSquatAnalyzer } from "./squatAnalyzer.js";
import { createSitupAnalyzer } from "./situpAnalyzer.js";
import { createJumpAnalyzer } from "./jumpAnalyzer.js";
import { createRunAnalyzer } from "./runAnalyzer.js";
import { createPushupAnalyzer } from "./pushupAnalyzer.js";
import { createBalanceAnalyzer, createPlankAnalyzer } from "./holdAnalyzer.js";

export const EXERCISES = {
  squat: {
    id: "squat", name: "Squat Assessment", category: "Strength", difficulty: "Beginner",
    mode: "camera-rep", available: true, duration: 60, make: createSquatAnalyzer,
    instructions: "Feet shoulder-width apart. Squat until thighs are parallel, then stand fully up.",
    camera: "Place camera 2–3 m away at hip height from the SIDE with full body in view.",
  },
  situp: {
    id: "situp", name: "Sit-up Assessment", category: "Core", difficulty: "Beginner",
    mode: "camera-rep", available: true, duration: 60, make: createSitupAnalyzer,
    instructions: "Lie on your back with knees bent and feet flat. Sit up under control and lower back down.",
    camera: "Film from the SIDE about 2 m away with your whole body in frame.",
  },
  jump: {
    id: "jump", name: "Vertical Jump Assessment", category: "Power", difficulty: "Intermediate",
    mode: "camera-rep", available: true, duration: 30, make: createJumpAnalyzer,
    instructions: "Stand tall, bend knees to load, jump straight up as high as possible, and land safely.",
    camera: "Place camera 2–3 m away so your whole body stays in frame at peak jump.",
  },
  run: {
    id: "run", name: "Short Run Assessment", category: "Speed", difficulty: "Intermediate",
    mode: "camera-rep", available: true, duration: 30, make: createRunAnalyzer,
    instructions: "Sprint in place with alternating high knees, driving each knee up to hip level.",
    camera: "Face the camera 2–3 m away with your full body from head to feet visible.",
  },
  pushup: {
    id: "pushup", name: "Push-up Assessment", category: "Strength", difficulty: "Intermediate",
    mode: "camera-rep", available: true, duration: 60, make: createPushupAnalyzer,
    instructions: "Hold a straight plank, lower chest until elbows reach ~90°, then press back up.",
    camera: "Place camera low on the floor from the SIDE or 3/4 angle.",
  },
  plank: {
    id: "plank", name: "Plank Assessment", category: "Core", difficulty: "Beginner",
    mode: "camera-hold", available: true, duration: 60, make: createPlankAnalyzer,
    instructions: "Hold a forearm plank keeping shoulders, hips, and ankles in a straight line. Stop if lower back aches.",
    camera: "Place camera low on the floor from the SIDE with your full body visible.",
    unit: "seconds", min: 5, max: 300, placeholder: "e.g. 45",
  },
  balance: {
    id: "balance", name: "Balance Assessment", category: "Balance", difficulty: "Beginner",
    mode: "camera-hold", available: true, duration: 45, make: createBalanceAnalyzer,
    instructions: "Stand on one leg with hands on hips and hold steady without hopping. Stop if you lose balance.",
    camera: "Face the camera 2–3 m away with full body in view.",
    unit: "seconds", min: 5, max: 180, placeholder: "e.g. 35",
  },
  flexibility: {
    id: "flexibility", name: "Flexibility Assessment", category: "Flexibility", difficulty: "Beginner",
    mode: "measurement", available: true, duration: 30,
    instructions: "Sit-and-Reach Test: Sit with legs straight, reach forward slowly without bouncing, and measure reach in cm (toes = 15 cm, past toes > 15 cm).",
    camera: "Measurement-based test (no camera required). Stop immediately if you feel sharp hamstring pain.",
    unit: "cm", min: -15, max: 60, placeholder: "e.g. 24",
  },
  agility: {
    id: "agility", name: "Agility Assessment", category: "Agility", difficulty: "Intermediate",
    mode: "measurement", available: true, duration: 30,
    instructions: "5-10-5 Shuttle Run (or 4×10m Shuttle): Time how fast you complete the shuttle with a stopwatch.",
    camera: "Measurement-based test (no camera required). Ensure non-slip surface and clear space.",
    unit: "seconds", min: 5, max: 40, placeholder: "e.g. 11.2",
  },
  cardio: {
    id: "cardio", name: "Cardiovascular Endurance", category: "Endurance", difficulty: "Intermediate",
    mode: "measurement", available: true, duration: 720,
    instructions: "12-Minute Run/Walk Test (Cooper): Measure total distance covered in 12 minutes in meters. Stop if dizzy or short of breath.",
    camera: "Measurement-based test (no camera required). Warm up before starting and hydrate well.",
    unit: "meters", min: 200, max: 4000, placeholder: "e.g. 2100",
  },
};
