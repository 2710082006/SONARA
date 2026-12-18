import api from "./api";

export async function askLoungeAssistant(loungeId, question) {
  const response = await api.post(
    `/lounges/${loungeId}/ai-assistant`,
    { question }
  );

  return response.data;
}