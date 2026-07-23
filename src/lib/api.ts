// In a real application, you should define these in your .env file
// Example: VITE_SUPABASE_URL=https://xyzcompany.supabase.co
// Example: VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR...

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "YOUR_SUPABASE_PROJECT_URL";
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "YOUR_SUPABASE_ANON_KEY";

/**
 * Fetches the result for a given USN via the Supabase Edge Function.
 *
 * @param usn The University Seat Number (e.g., "1CR20CS001")
 * @returns The JSON response from the edge function
 */
export async function fetchResult(usn: string) {
  const functionUrl = `${SUPABASE_URL}/functions/v1/vtu-result`;

  try {
    const response = await fetch(functionUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({
        usn
      })
    });

    if (!response.ok) {
      // Attempt to extract error message if provided by the backend
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Request failed with status ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error(`Error calling vtu-result edge function for USN ${usn}:`, error);
    throw error;
  }
}
