import { create } from 'zustand';
import { CardState } from './types';

export const useCardStore = create<CardState>((set) => ({
  name: '',
  email: '',
  jobTitle: '',
  school: '',
  phoneNumber: '',
  github: '',
  linkedin: '',
  showQrCode: false,
  showGithub: false,
  showLinkedin: false,
  qrCodeLink: '',
  color: '#784e97', // Default primary purple
  fontColor: '#FFFFFF', // Default white
  font: `${import.meta.env.BASE_URL}fonts/Monocraft-ttf/Monocraft.ttf`, // Default Monocraft
  fontBold: true, // Default bold
  filletRadius: 3, // Default 3mm fillet
  setName: (name) => set({ name }),
  setEmail: (email) => set({ email }),
  setJobTitle: (jobTitle) => set({ jobTitle }),
  setSchool: (school) => set({ school }),
  setPhoneNumber: (phoneNumber) => set({ phoneNumber }),
  setGithub: (github) => set({ github }),
  setLinkedin: (linkedin) => set({ linkedin }),
  setShowQrCode: (showQrCode) => set({ showQrCode }),
  setShowGithub: (showGithub) => set({ showGithub }),
  setShowLinkedin: (showLinkedin) => set({ showLinkedin }),
  setQrCodeLink: (qrCodeLink) => set({ qrCodeLink }),
  setColor: (color) => set({ color }),
  setFontColor: (fontColor) => set({ fontColor }),
  setFontBold: (fontBold) => set({ fontBold }),
  setFilletRadius: (filletRadius) => set({ filletRadius }),
}));
