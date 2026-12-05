export type TutorLevel = "Class 8" | "BTech" | "Interview";
export const TUTOR_LEVELS: TutorLevel[] = ["Class 8", "BTech", "Interview"];

// Scene = animated illustrated flow rendered by components/tutor/SceneDiagram.tsx.
// It travels through the existing `mermaid` string field as JSON, so BoloExperience.tsx needs no edits.
const scene = (title: string, steps: [string, string][]) =>
  JSON.stringify({
    title,
    nodes: steps.map(([emoji, label], i) => ({ id: "n" + i, emoji, label, col: i % 4, row: Math.floor(i / 4) })),
    edges: steps.slice(1).map((_, i) => ({ from: "n" + i, to: "n" + (i + 1) })),
  });

export type BoloTopic = {
  id: string;
  indexLabel: string;
  title: string;
  tag: string;
  color: string;
  sampleQuestion: string;
  offlineSample: { explanation: string; mermaid: string; followups: string[] };
};

export const BOLO_TOPICS: BoloTopic[] = [
  { id: "newton", indexLabel: "01", title: "Newton's Laws", tag: "PHYSICS", color: "#FFE600",
    sampleQuestion: "Newton ke teen laws cricket ke example se samjhao",
    offlineSample: {
      explanation: "Newton ke teen laws simple hain. Pehla: cheez apni halat mein rehti hai jab tak force na lage, jaise ball ruki rehti hai jab tak bat na maaro. Doosra: F = m × a, yani halki ball door jaati hai, bhaari ball kam. Teesra: har action ka equal aur opposite reaction hota hai, bat ball ko maarta hai aur ball bat ko.",
      mermaid: scene("Newton's Laws", [["🏏", "Ball ruki hai"], ["💥", "Bat ka force"], ["🚀", "F = m × a"], ["↩️", "Reaction"]]),
      followups: ["Aur simple batao", "Example do", "Quiz lo"] } },
  { id: "dbms", indexLabel: "02", title: "DBMS Normalization", tag: "DBMS", color: "#00E5FF",
    sampleQuestion: "DBMS normalization mess ke example se samjhao",
    offlineSample: {
      explanation: "Normalization matlab data ka kachra saaf karna. 1NF mein har cell mein ek hi value. 2NF mein partial dependency hatao. 3NF mein transitive dependency hatao. Mess ki thali jaisa: har item apne alag khane mein, ek hi katori mein sab kuch nahi.",
      mermaid: scene("Normalization", [["🗂️", "Messy table"], ["1️⃣", "1NF: atomic"], ["2️⃣", "2NF: no partial"], ["3️⃣", "3NF: no transitive"]]),
      followups: ["Aur simple batao", "Example do", "Quiz lo"] } },
  { id: "oop", indexLabel: "03", title: "OOP in Java", tag: "JAVA", color: "#FF3D8B",
    sampleQuestion: "Java OOP ke 4 pillars chai ke example se samjhao",
    offlineSample: {
      explanation: "Class blueprint hai aur object asli cheez. Chai ki recipe class hai, tumhara cup object. Encapsulation: data ko andar band rakho. Inheritance: purani class se features lo. Polymorphism: ek naam, alag kaam. Abstraction: sirf zaroori cheez dikhao.",
      mermaid: scene("OOP Pillars", [["📘", "Class"], ["☕", "Object"], ["🔒", "Encapsulation"], ["🧬", "Inheritance"], ["🎭", "Polymorphism"]]),
      followups: ["Aur simple batao", "Example do", "Quiz lo"] } },
  { id: "bsearch", indexLabel: "04", title: "Binary Search", tag: "DSA", color: "#B6FF3B",
    sampleQuestion: "Binary search dictionary ke example se samjhao",
    offlineSample: {
      explanation: "Binary search sorted array mein aadha-aadha kaat ke dhoondhta hai. Beech wala dekho. Chhota hai to right jao, bada hai to left. Dictionary mein word aise hi dhoondhte ho. Time lagta hai O(log n).",
      mermaid: scene("Binary Search", [["📚", "Sorted array"], ["🎯", "Beech dekho"], ["✂️", "Aadha hatao"], ["✅", "Mil gaya"]]),
      followups: ["Aur simple batao", "Example do", "Quiz lo"] } },
  { id: "tcpip", indexLabel: "05", title: "TCP/IP", tag: "NETWORKS", color: "#7C3AED",
    sampleQuestion: "TCP/IP local train ke example se samjhao",
    offlineSample: {
      explanation: "IP address batata hai kahan jaana hai, TCP batata hai kaise pahunchna hai. Data packets mein tootta hai, har packet ki rasid aati hai, kho jaye to dobara bhejte hain. Local train jaisa: station ka pata ho aur ticket check bhi ho.",
      mermaid: scene("TCP/IP", [["💻", "Tumhara device"], ["📦", "Packets"], ["🌐", "IP routing"], ["✅", "ACK wapas"]]),
      followups: ["Aur simple batao", "Example do", "Quiz lo"] } },
  { id: "photo", indexLabel: "06", title: "Photosynthesis", tag: "BIOLOGY", color: "#FFE600",
    sampleQuestion: "Photosynthesis ko simple Hinglish mein samjhao",
    offlineSample: {
      explanation: "Paudha sunlight, paani aur CO2 se glucose aur oxygen banata hai. Chlorophyll solar panel jaisa kaam karta hai. Poora kaam chloroplast ki kitchen mein hota hai.",
      mermaid: scene("Photosynthesis", [["🌞", "Sunlight"], ["💧", "Paani + CO2"], ["🍃", "Chloroplast"], ["🍬", "Glucose + O2"]]),
      followups: ["Aur simple batao", "Example do", "Quiz lo"] } },
];

export type TutorLanguage = "Hinglish" | "Hindi" | "English" | "Tamil" | "Bengali" | "Marathi";
export const TUTOR_LANGUAGES: TutorLanguage[] = ["Hinglish", "Hindi", "English", "Tamil", "Bengali", "Marathi"];
export const LANG_CODE: Record<TutorLanguage, string> = {
  Hinglish: "hi-IN", Hindi: "hi-IN", English: "en-IN", Tamil: "ta-IN", Bengali: "bn-IN", Marathi: "mr-IN",
};
