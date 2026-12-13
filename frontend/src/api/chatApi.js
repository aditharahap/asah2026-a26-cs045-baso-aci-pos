import axiosClient from './axiosClient.js';

export const chatApi = {
  async ask(pertanyaan) {
    const { data } = await axiosClient.post('/ai/chat', { pertanyaan }, { timeout: 20000 });
    if (!data?.success || !data.data?.jawaban) {
      throw new Error('Respons chatbot tidak lengkap.');
    }
    return data.data;
  },
};
