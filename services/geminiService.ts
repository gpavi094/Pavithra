import { GoogleGenAI } from "@google/genai";
import { AtomData, BondData, MoleculeLevel, VALENCE_ELECTRONS, AtomType } from "../types";

const getAI = () => {
  if (!process.env.API_KEY) return null;
  return new GoogleGenAI({ apiKey: process.env.API_KEY });
};

export const getMoleculeHint = async (
  level: MoleculeLevel,
  atoms: AtomData[],
  bonds: BondData[]
): Promise<string> => {
  const ai = getAI();
  if (!ai) return "Please configure your API Key to ask Dr. Bond.";

  // Construct a textual representation of the current state
  const atomSummary = atoms.map(a => `${a.type} (ID: ${a.id.substring(0,4)})`).join(", ");
  const bondSummary = bonds.map(b => 
    `Bond between ${atoms.find(a=>a.id===b.sourceId)?.type} and ${atoms.find(a=>a.id===b.targetId)?.type} (Order: ${b.order})`
  ).join("; ");

  const prompt = `
    You are Dr. Bond, a zany, enthusiastic cartoon chemist with big glasses and messy hair. 
    Speak in a fun, educational tone! 
    
    The user is playing a game to build: ${level.name} (${level.formula}).
    
    Current Board State:
    Atoms: ${atomSummary || "None"}
    Bonds: ${bondSummary || "None"}
    
    YOUR TASK:
    1. Analyze their mistake or next step.
    2. Provide a hint about which atoms to connect or bond orders.
    3. IMPORTANT: Briefly mention if the bonds in this molecule are Covalent or Ionic and why (e.g., "Since we are sharing electrons between non-metals, these are Covalent bonds!"). 
    4. Mention the specific bond types (sigma/pi) if relevant but keep it simple.
    
    Keep the response under 4 sentences. Be helpful but don't just solve it immediately.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    return response.text || "Dr. Bond is thinking... check your valence electrons!";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Dr. Bond is out to lunch (Network Error).";
  }
};

export const getFunFact = async (moleculeName: string): Promise<string> => {
  const ai = getAI();
  if (!ai) return "Did you know molecules make up everything?";

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `You are Dr. Bond, a cartoon chemist. Tell me a surprising, short scientific fact about ${moleculeName}. Keep it under 20 words.`,
    });
    return response.text || `${moleculeName} is fascinating!`;
  } catch (error) {
    return `${moleculeName} is a key building block of our world.`;
  }
};