/* DOM elements */
const chatForm = document.getElementById("chatForm");
const userInput = document.getElementById("userInput");
const chatWindow = document.getElementById("chatWindow");

/* System prompt to guide the AI assistant */
const SYSTEM_PROMPT =
  "You are a helpful and knowledgeable assistant for L'Oréal. Only answer questions related to L'Oréal products, skincare and haircare routines, beauty recommendations, and how to choose or use L'Oréal items. If a question is unrelated to L'Oréal or its offerings, politely redirect the user to ask a relevant question.";

/* Store conversation history for better context */
// This array keeps track of ALL messages in the conversation
// Each time we send a request to OpenAI, we include the entire history
// This allows the AI to remember what was said earlier in the conversation
let conversationHistory = [
  {
    role: "system",
    content: SYSTEM_PROMPT,
  },
];

/* Set initial welcome message */
chatWindow.textContent =
  "👋 Hello! I'm your L'Oréal Beauty Assistant. Ask me about skincare routines, makeup tips, or product recommendations!";

/* Function to add messages to the chat window */
function addMessage(message, isUser = false) {
  // Create a new message element
  const messageDiv = document.createElement("div");
  messageDiv.classList.add("msg");

  // Add different styling for user vs AI messages
  if (isUser) {
    messageDiv.classList.add("user");
    messageDiv.textContent = `You: ${message}`;
  } else {
    messageDiv.classList.add("ai");
    // For AI messages, we'll start with just the prefix
    messageDiv.innerHTML = `L'Oréal Assistant: `;
  }

  // Add the message to the chat window
  chatWindow.appendChild(messageDiv);

  // Scroll to the bottom to show the latest message
  chatWindow.scrollTop = chatWindow.scrollHeight;

  // Return the message div so we can use it for typing animation
  return messageDiv;
}

/* Function to create typing animation effect */
async function typeMessage(messageDiv, text) {
  // Convert line breaks to <br> tags for HTML display
  const formattedText = text.replace(/\n/g, "<br>");

  // We'll build the message character by character
  let currentText = "";

  // Loop through each character in the formatted text
  for (let i = 0; i < formattedText.length; i++) {
    // Add the next character to our current text
    currentText += formattedText[i];

    // Update the message div with the current text
    messageDiv.innerHTML = `L'Oréal Assistant: ${currentText}`;

    // Scroll to bottom to keep the typing in view
    chatWindow.scrollTop = chatWindow.scrollHeight;

    // Wait a short time before adding the next character
    // This creates the typing effect - reduced from 30ms to 15ms for faster typing
    await new Promise((resolve) => setTimeout(resolve, 15)); // 15ms delay per character (faster!)
  }
}

/* Function to create typing animation with dots */
async function showTypingAnimation(messageDiv) {
  // Start with the basic prefix
  messageDiv.innerHTML = `L'Oréal Assistant: `;

  // Add typing dots animation - cycle through 1, 2, 3 dots
  const typingDots = ["", ".", "..", "..."];
  let dotIndex = 0;

  // Show typing animation for about 2 seconds (20 cycles × 100ms = 2000ms)
  for (let i = 0; i < 20; i++) {
    // Update the message with current number of dots
    messageDiv.innerHTML = `L'Oréal Assistant: ${typingDots[dotIndex]}`;

    // Move to next dot pattern (cycle through 0, 1, 2, 3)
    dotIndex = (dotIndex + 1) % typingDots.length;

    // Wait 100ms before showing next dot pattern
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Scroll to keep animation visible
    chatWindow.scrollTop = chatWindow.scrollHeight;
  }
}

/* Function to call OpenAI API via Cloudflare Worker */
async function callOpenAI(userMessage) {
  try {
    // Add the NEW user message to our conversation history
    // This keeps track of what the user just said
    conversationHistory.push({
      role: "user",
      content: userMessage,
    });

    // Make API request to your Cloudflare Worker
    // The worker will handle the OpenAI API call securely
    const response = await fetch("https://aot-worker.elieboss192.workers.dev/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: conversationHistory, // Send the entire conversation history
        max_tokens: 500, // Limit response length
        temperature: 0.4, // Lower temperature for more focused, consistent responses
        frequency_penalty: 0.8, // Reduce repetitive responses by penalizing frequent tokens
      }),
    });

    // Check if the API request was successful
    if (!response.ok) {
      throw new Error(`API request failed: ${response.status}`);
    }

    // Parse the response from the Cloudflare Worker
    const data = await response.json();

    // Extract the AI's response message
    // Cloudflare Worker should return the same format as OpenAI
    const aiResponse = data.choices[0].message.content;

    // Add the AI's response to our conversation history too
    // This way the AI remembers what it said before
    conversationHistory.push({
      role: "assistant",
      content: aiResponse,
    });

    // Create the AI message div and start typing animation
    const aiMessageDiv = addMessage("", false); // Empty message to start
    await typeMessage(aiMessageDiv, aiResponse);

    return true; // Return success status
  } catch (error) {
    // Handle any errors that occur
    console.error("Error calling Cloudflare Worker:", error);

    // Create error message div and show typing animation first
    const errorMessageDiv = addMessage("", false);
    await showTypingAnimation(errorMessageDiv); // Show human-like typing animation
    await typeMessage(
      errorMessageDiv,
      "Sorry, I'm having trouble connecting right now. Please try again!"
    );

    return false; // Return error status
  }
}

/* Handle form submission */
chatForm.addEventListener("submit", async (e) => {
  // Prevent the form from refreshing the page
  e.preventDefault();

  // Get the user's message and remove extra spaces
  const message = userInput.value.trim();

  // Don't send empty messages
  if (!message) return;

  // Display the user's message in the chat
  addMessage(message, true);

  // Clear the input field - THIS IS ALREADY WORKING!
  userInput.value = "";

  // Show a loading message while waiting for AI response
  const thinkingMessage = document.createElement("div");
  thinkingMessage.classList.add("msg", "ai");
  thinkingMessage.textContent = "L'Oréal Assistant: Thinking...";
  chatWindow.appendChild(thinkingMessage);
  chatWindow.scrollTop = chatWindow.scrollHeight;

  // Call the OpenAI API with the user's message
  const success = await callOpenAI(message);

  // Remove the "Thinking..." message after getting response
  if (thinkingMessage.parentNode) {
    chatWindow.removeChild(thinkingMessage);
  }
});

/* Allow sending message with Enter key */
userInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    chatForm.dispatchEvent(new Event("submit"));
  }
});
  