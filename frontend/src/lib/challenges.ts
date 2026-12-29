import type { Language } from "@/components/code-editor";

export interface Challenge {
  id: string;
  title: string;
  description: string;
  language: Language;
  starter: string;
  expected: readonly string[];
  hint: string;
}

export const challenges: readonly Challenge[] = [
  { id: "python-sum", title: "Add prices", description: "Calculate the total of 12, 3 and 45 and print the result.", language: "python", starter: "prices = [12, 3, 45]\n# Print the total\n", expected: ["60"], hint: "Python's sum() adds the elements in a list." },
  { id: "python-loop", title: "Loop through values", description: "Print the squares of 1, 2 and 3, each on a new line.", language: "python", starter: "for number in range(1, 4):\n    # Print the square\n    pass\n", expected: ["1", "4", "9"], hint: "Multiplying a number by itself gives its square." },
  { id: "csharp-total", title: "Calculate an invoice", description: "Calculate 4 items at 25 each and print the total.", language: "csharp", starter: "using System;\nint quantity = 4;\nint price = 25;\n// Print the total.\n", expected: ["100"], hint: "Multiply quantity by price and use Console.WriteLine." },
  { id: "csharp-conditions", title: "Check a score", description: "Print Pass if the score is at least 60; otherwise print Fail.", language: "csharp", starter: "using System;\nint score = 75;\n// Add an if/else statement.\n", expected: ["Pass"], hint: "Use the >= comparison operator." },
  { id: "sql-select", title: "Find affordable products", description: "Select only the names of products priced below 20, sorted by name.", language: "sql", starter: "SELECT name FROM products\n-- Add a filter and sort order\n", expected: ['["name"]', '["Notebook"]', '["Pen"]'], hint: "Use WHERE price < 20 and ORDER BY name." },
  { id: "sql-join", title: "Join orders and products", description: "Select each product name and quantity from orders, sorted by order ID.", language: "sql", starter: "SELECT products.name, orders.quantity\nFROM orders\n-- Join products and sort the result\n", expected: ['["name", "quantity"]', '["Notebook", 2]', '["Pen", 5]', '["Backpack", 1]'], hint: "Match orders.product_id to products.id." },
  { id: "javascript-array", title: "Transform a list", description: "Print each doubled value in [1, 2, 3] on its own line.", language: "javascript", starter: "const numbers = [1, 2, 3];\n// Print each doubled value.\n", expected: ["2", "4", "6"], hint: "Use a for...of loop or forEach()." },
  { id: "javascript-function", title: "Build a function", description: "Define a function that adds two numbers; print the result for 7 and 8.", language: "javascript", starter: "function add(a, b) {\n  // Return their sum.\n}\nconsole.log(add(7, 8));", expected: ["15"], hint: "Return a + b from the function." },
];

export function checkOutput(actual: readonly string[], expected: readonly string[]): boolean {
  const normalize = (lines: readonly string[]) => lines.map(line => line.trim()).filter(Boolean);
  const left = normalize(actual);
  const right = normalize(expected);
  return left.length === right.length && left.every((line, index) => line === right[index]);
}


// Curriculum-linked checks are intentionally explicit, not inferred from prose.
export const lessonChecks: Record<string, Challenge> = {
  "py-funktionen-typen": { id: "lesson-price", title: "Price calculation", description: "Implement total(price, quantity) and print total(12, 3) and total(5, 4) on separate lines.", language: "python", starter: "def total(price, quantity):\n    # Return the total\n    pass\nprint(total(12, 3))\nprint(total(5, 4))", expected: ["36", "20"], hint: "Return the product of the two parameters." },
  "py-kontrollfluss-daten": { id: "lesson-positive", title: "Filter positive numbers", description: "Print only positive values from [-2, 3, 0, 5, -1], on separate lines.", language: "python", starter: "numbers = [-2, 3, 0, 5, -1]\nfor number in numbers:\n    # Check whether the number is positive\n    pass", expected: ["3", "5"], hint: "Compare each number with zero." },
  "py-fehler-tests": { id: "lesson-assertions", title: "Assertions", description: "Write assertions for double(2) and double(0), then print OK if both pass.", language: "python", starter: "def double(n):\n    return n * 2\n# Add two assertions here\n# Print OK", expected: ["OK"], hint: "assert double(2) == 4. This is an output check, so inspect your assertions yourself." },
  "py-module-dateien": { id: "lesson-json", title: "Read JSON", description: "Decode the given JSON object and print its name field.", language: "python", starter: `import json\nsource = '{"name":"Ada"}'\n# Decode and print the name`, expected: ["Ada"], hint: "Use json.loads(source) and access the name key." },
  "py-klassen-regex": { id: "lesson-regex", title: "Validate a code", description: "Print True if AB1234 matches two uppercase ASCII letters followed by four digits, and False for invalid input.", language: "python", starter: 'import re\nfor code in ["AB1234", "A1234"]:\n    # Check the whole string with re.fullmatch\n    pass', expected: ["True", "False"], hint: "Use [A-Z]{2}[0-9]{4} with re.fullmatch." },
  "sql-abfragen": challenges[4],
  "sql-beziehungen-joins": challenges[5],
};
