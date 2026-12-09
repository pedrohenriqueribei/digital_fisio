import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { storage } from '../services/storage';
import { db, isFirebaseConfigured } from '../services/firebase';
import { apiRequest } from '../services/apiClient';
import { Appointment, ChatMessage, isProfessionalRole } from '../types';
import defaultStudioAvatar from '../assets/images/clinic_telehealth_studio_1795294982620.jpg';
import {
  collection,
  doc,
  setDoc,
  addDoc,
  onSnapshot,
  getDoc,
} from 'firebase/firestore';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  MessageSquare,
  Send,
  ExternalLink,
  Shield,
  Clock,
  FileEdit,
  CheckCircle2,
  Wifi,
} from 'lucide-react';

interface VirtualRoomProps {
  appointment: Appointment;
  onLeave: () => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  ],
  iceCandidatePoolSize: 10,
};

function isSafeHttpsUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const VirtualRoom: React.FC<VirtualRoomProps> = ({ appointment, onLeave }) => {
  const { user } = useAuth();
  const isProfessional = isProfessionalRole(user?.role);

  const [micActive, setMicActive] = useState(true);
  const [videoActive, setVideoActive] = useState(true);
  const [cameraError, setCameraError] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [remoteConnected, setRemoteConnected] = useState(false);
  const [rtcStatus, setRtcStatus] = useState<'connecting' | 'waiting' | 'connected' | 'failed'>('waiting');

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    storage.getChatMessages(appointment.id)
  );
  const [chatInput, setChatInput] = useState('');
  const [chatOpen, setChatOpen] = useState(true);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  const [notesOpen, setNotesOpen] = useState(false);
  const [sessionNotes, setSessionNotes] = useState('');
  const [notesSaved, setNotesSaved] = useState(false);

  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setElapsedSeconds(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const unsub = storage.subscribeChat(appointment.id, updatedMsgs => {
      setMessages(updatedMsgs);
    });
    return () => unsub();
  }, [appointment.id]);

  // Initialize local camera/mic + real WebRTC P2P signaling via Firestore callSessions/{appointmentId}
  useEffect(() => {
    let active = true;
    const unsubs: Array<() => void> = [];

    async function initMediaAndWebRTC() {
      let localStream: MediaStream | null = null;
      try {
        localStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
        if (!active) {
          localStream.getTracks().forEach(t => t.stop());
          return;
        }
        streamRef.current = localStream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = localStream;
        }
        setCameraReady(true);
        setCameraError(false);
      } catch {
        setCameraError(true);
      }

      if (typeof RTCPeerConnection === 'undefined') {
        setRtcStatus('failed');
        return;
      }

      try {
        const pc = new RTCPeerConnection(RTC_CONFIG);
        peerRef.current = pc;

        const remoteStream = new MediaStream();
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remoteStream;
        }

        if (localStream) {
          localStream.getTracks().forEach(track => {
            pc.addTrack(track, localStream!);
          });
        }

        pc.ontrack = event => {
          event.streams[0]?.getTracks().forEach(track => {
            remoteStream.addTrack(track);
          });
          if (remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = remoteStream;
          }
          setRemoteConnected(true);
          setRtcStatus('connected');
        };

        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'connected') {
            setRemoteConnected(true);
            setRtcStatus('connected');
          } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'closed') {
            setRemoteConnected(false);
            setRtcStatus('waiting');
          } else if (pc.connectionState === 'failed') {
            setRemoteConnected(false);
            setRtcStatus('failed');
          }
        };

        if (!isFirebaseConfigured || !db) {
          let appliedCandidates = 0;
          const pollSignal = async () => {
            if (!active) return;
            try {
              const res = await apiRequest<{
                session: {
                  offer?: RTCSessionDescriptionInit;
                  answer?: RTCSessionDescriptionInit;
                  offerCandidates?: RTCIceCandidateInit[];
                  answerCandidates?: RTCIceCandidateInit[];
                } | null;
              }>(`/api/call-sessions/${encodeURIComponent(appointment.id)}`);
              const session = res.session;
              if (!session) return;

              if (isProfessional) {
                if (!pc.currentRemoteDescription && session.answer) {
                  setRtcStatus('connecting');
                  await pc.setRemoteDescription(new RTCSessionDescription(session.answer));
                }
                const list = session.answerCandidates || [];
                while (appliedCandidates < list.length) {
                  const cand = list[appliedCandidates++];
                  await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
                }
              } else {
                if (!pc.currentRemoteDescription && session.offer) {
                  setRtcStatus('connecting');
                  await pc.setRemoteDescription(new RTCSessionDescription(session.offer));
                  const answerDescription = await pc.createAnswer();
                  await pc.setLocalDescription(answerDescription);
                  await apiRequest(`/api/call-sessions/${encodeURIComponent(appointment.id)}`, {
                    method: 'PUT',
                    body: JSON.stringify({
                      answer: {
                        type: answerDescription.type,
                        sdp: answerDescription.sdp,
                      },
                    }),
                  });
                }
                const list = session.offerCandidates || [];
                while (appliedCandidates < list.length) {
                  const cand = list[appliedCandidates++];
                  await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
                }
              }
            } catch {
              // ignore transient polling error
            }
          };

          if (isProfessional) {
            setRtcStatus('waiting');
            pc.onicecandidate = event => {
              if (event.candidate) {
                apiRequest(`/api/call-sessions/${encodeURIComponent(appointment.id)}`, {
                  method: 'PUT',
                  body: JSON.stringify({ offerCandidate: event.candidate.toJSON() }),
                }).catch(() => {});
              }
            };
            const offerDescription = await pc.createOffer({
              offerToReceiveAudio: true,
              offerToReceiveVideo: true,
            });
            await pc.setLocalDescription(offerDescription);
            await apiRequest(`/api/call-sessions/${encodeURIComponent(appointment.id)}`, {
              method: 'PUT',
              body: JSON.stringify({
                offer: {
                  type: offerDescription.type,
                  sdp: offerDescription.sdp,
                },
              }),
            });
          } else {
            setRtcStatus('waiting');
            pc.onicecandidate = event => {
              if (event.candidate) {
                apiRequest(`/api/call-sessions/${encodeURIComponent(appointment.id)}`, {
                  method: 'PUT',
                  body: JSON.stringify({ answerCandidate: event.candidate.toJSON() }),
                }).catch(() => {});
              }
            };
          }

          await pollSignal();
          const pollTimer = setInterval(() => {
            pollSignal();
          }, 2000);
          unsubs.push(() => clearInterval(pollTimer));
          return;
        }

        const callDocRef = doc(db, 'callSessions', appointment.id);
        const offerCandidatesCol = collection(callDocRef, 'offerCandidates');
        const answerCandidatesCol = collection(callDocRef, 'answerCandidates');

        if (isProfessional) {
          setRtcStatus('waiting');
          pc.onicecandidate = event => {
            if (event.candidate) {
              addDoc(offerCandidatesCol, event.candidate.toJSON()).catch(() => {});
            }
          };

          const offerDescription = await pc.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: true,
          });
          await pc.setLocalDescription(offerDescription);

          await setDoc(callDocRef, {
            appointmentId: appointment.id,
            psychologistId: appointment.psychologistId,
            patientId: appointment.patientId,
            offer: {
              type: offerDescription.type,
              sdp: offerDescription.sdp,
            },
            updatedAt: new Date().toISOString(),
          });

          unsubs.push(
            onSnapshot(callDocRef, snapshot => {
              const data = snapshot.data();
              if (!pc.currentRemoteDescription && data?.answer) {
                setRtcStatus('connecting');
                const answerDesc = new RTCSessionDescription(data.answer);
                pc.setRemoteDescription(answerDesc).catch(() => {});
              }
            })
          );

          unsubs.push(
            onSnapshot(answerCandidatesCol, snapshot => {
              snapshot.docChanges().forEach(change => {
                if (change.type === 'added') {
                  pc.addIceCandidate(new RTCIceCandidate(change.doc.data())).catch(() => {});
                }
              });
            })
          );
        } else {
          setRtcStatus('waiting');
          pc.onicecandidate = event => {
            if (event.candidate) {
              addDoc(answerCandidatesCol, event.candidate.toJSON()).catch(() => {});
            }
          };

          const answerFromOffer = async (offerData: RTCSessionDescriptionInit) => {
            if (pc.currentRemoteDescription) return;
            setRtcStatus('connecting');
            await pc.setRemoteDescription(new RTCSessionDescription(offerData));
            const answerDescription = await pc.createAnswer();
            await pc.setLocalDescription(answerDescription);
            await setDoc(
              callDocRef,
              {
                answer: {
                  type: answerDescription.type,
                  sdp: answerDescription.sdp,
                },
                updatedAt: new Date().toISOString(),
              },
              { merge: true }
            );
          };

          const initialSnap = await getDoc(callDocRef);
          if (initialSnap.exists() && initialSnap.data()?.offer) {
            await answerFromOffer(initialSnap.data().offer);
          }

          unsubs.push(
            onSnapshot(callDocRef, snapshot => {
              const data = snapshot.data();
              if (!pc.currentRemoteDescription && data?.offer) {
                answerFromOffer(data.offer).catch(() => {});
              }
            })
          );

          unsubs.push(
            onSnapshot(offerCandidatesCol, snapshot => {
              snapshot.docChanges().forEach(change => {
                if (change.type === 'added') {
                  pc.addIceCandidate(new RTCIceCandidate(change.doc.data())).catch(() => {});
                }
              });
            })
          );
        }
      } catch {
        setRtcStatus('waiting');
      }
    }

    initMediaAndWebRTC();

    return () => {
      active = false;
      unsubs.forEach(u => {
        try {
          u();
        } catch {
          // ignore cleanup errors
        }
      });
      if (peerRef.current) {
        peerRef.current.close();
        peerRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, [appointment.id, appointment.patientId, appointment.psychologistId, isProfessional]);

  const toggleMic = () => {
    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach(track => {
        track.enabled = !micActive;
      });
    }
    setMicActive(!micActive);
  };

  const toggleVideo = () => {
    if (streamRef.current) {
      streamRef.current.getVideoTracks().forEach(track => {
        track.enabled = !videoActive;
      });
    }
    setVideoActive(!videoActive);
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !user) return;

    const sent = storage.sendChatMessage({
      appointmentId: appointment.id,
      senderId: user.id,
      senderName: user.name,
      senderRole: user.role,
      text: chatInput.trim(),
    });

    setMessages(prev => [...prev, sent]);
    setChatInput('');
    setTimeout(() => {
      if (chatScrollRef.current) {
        chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
      }
    }, 100);
  };

  const handleSaveNotes = () => {
    if (!sessionNotes.trim() || !isProfessional) return;

    const existingRecord = storage.getRecordByAppointment(appointment.id);
    storage.saveMedicalRecord({
      id: existingRecord?.id,
      appointmentId: appointment.id,
      patientId: appointment.patientId,
      patientName: appointment.patientName,
      psychologistId: appointment.psychologistId,
      professionalType: appointment.professionalType,
      careCategory: appointment.careCategory,
      sessionDate: appointment.date,
      chiefComplaint: existingRecord?.chiefComplaint || appointment.notesFromPatient || 'Sessão online',
      clinicalEvolution: (existingRecord?.clinicalEvolution ? existingRecord.clinicalEvolution + '\n' : '') + sessionNotes,
      privateNotes: existingRecord?.privateNotes || '',
    });

    setNotesSaved(true);
    setTimeout(() => setNotesSaved(false), 3000);
  };

  // Only professionals mark consultation completed; patients cleanly exit room
  const handleEndSession = () => {
    if (isProfessional) {
      storage.updateAppointmentStatus(appointment.id, 'completed');
    }
    if (peerRef.current) {
      peerRef.current.close();
      peerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    onLeave();
  };

  const formatTimer = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60)
      .toString()
      .padStart(2, '0');
    const secs = (totalSeconds % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  };

  const formatMsgTime = (isoOrClock: string) => {
    const dt = new Date(isoOrClock);
    if (!Number.isNaN(dt.getTime()) && isoOrClock.includes('T')) {
      return dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    }
    return isoOrClock;
  };

  const hasSafeExternalUrl = isSafeHttpsUrl(appointment.meetingUrl);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col text-slate-100 overflow-hidden font-sans">
      {/* Top Bar da Sala Virtual */}
      <div className="h-14 border-b border-slate-800 bg-slate-900/90 px-4 sm:px-6 flex items-center justify-between shrink-0 gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <Shield className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-semibold text-slate-200 hidden sm:inline">
              Sala Virtual Digital Fisio (WebRTC P2P)
            </span>
          </div>
          <span className="text-slate-600 hidden sm:inline">·</span>
          <span className="text-xs text-slate-400 truncate">
            {isProfessional ? `Paciente: ${appointment.patientName}` : `Especialista: ${appointment.psychologistName}`}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {hasSafeExternalUrl && (
            <a
              href={appointment.meetingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-400 hover:text-teal-300 bg-teal-950/60 border border-teal-800 rounded-lg transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Abrir Sala Externa
            </a>
          )}

          <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-800 rounded-lg text-xs font-semibold text-slate-300 tabular-nums">
            <Clock className="w-3.5 h-3.5 text-teal-400" />
            <span>{formatTimer(elapsedSeconds)} / 50:00</span>
          </div>

          <button
            onClick={handleEndSession}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors shadow-xs"
          >
            <PhoneOff className="w-3.5 h-3.5" />
            <span>{isProfessional ? 'Finalizar Sessão' : 'Sair da Sala'}</span>
          </button>
        </div>
      </div>

      {/* Main Video & Content Area */}
      <div className="flex-1 flex overflow-hidden relative">
        <div className="flex-1 p-4 flex flex-col items-center justify-center relative bg-slate-950">
          <div className="w-full h-full max-w-5xl max-h-[82vh] grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Box 1: Remote Participant (Live WebRTC Stream or Waiting Fallback) */}
            <div className="relative rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden flex flex-col items-center justify-center shadow-lg">
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className={`w-full h-full object-cover ${remoteConnected ? 'block' : 'hidden'}`}
              />

              {!remoteConnected && (
                <div className="flex flex-col items-center justify-center p-6 text-center">
                  <div className="w-28 h-28 rounded-full overflow-hidden border-2 border-slate-700 shadow-md mb-3">
                    {isProfessional ? (
                      <div className="w-full h-full bg-teal-900/60 flex items-center justify-center text-teal-200 text-3xl font-bold">
                        {appointment.patientName.charAt(0)}
                      </div>
                    ) : (
                      <img
                        src={appointment.psychologistAvatar || defaultStudioAvatar}
                        alt={appointment.psychologistName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>

                  <span className="text-sm font-semibold text-slate-200">
                    {isProfessional ? appointment.patientName : appointment.psychologistName}
                  </span>
                  <span className="text-xs text-slate-400 mt-0.5">
                    {isProfessional ? 'Paciente em atendimento' : (appointment.psychologistCrp || 'Especialista')}
                  </span>

                  <div className="inline-flex items-center gap-1.5 mt-3 px-3 py-1 rounded-full bg-slate-800/90 border border-slate-700 text-[11px] text-slate-300">
                    <Wifi className={`w-3.5 h-3.5 ${rtcStatus === 'failed' ? 'text-amber-400' : 'text-teal-400'}`} />
                    <span>
                      {rtcStatus === 'connecting'
                        ? 'Estabelecendo conexão WebRTC...'
                        : rtcStatus === 'failed'
                        ? 'Conexão direta indisponível — utilize link externo ou chat'
                        : 'Aguardando participante entrar na sala...'}
                    </span>
                  </div>
                </div>
              )}

              <div className="absolute bottom-3 left-3 bg-slate-950/75 backdrop-blur-xs px-2.5 py-1 rounded text-[11px] text-slate-200 flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${remoteConnected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                <span>{isProfessional ? appointment.patientName : appointment.psychologistName}</span>
              </div>
            </div>

            {/* Box 2: Local User Camera Stream */}
            <div className="relative rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden flex items-center justify-center shadow-lg">
              {cameraReady && videoActive ? (
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover -scale-x-100"
                />
              ) : (
                <div className="text-center p-6">
                  <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-slate-700 mx-auto mb-3">
                    {user?.avatar ? (
                      <img
                        src={user.avatar}
                        alt={user.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-slate-800 text-slate-300 flex items-center justify-center text-2xl font-bold">
                        {user?.name.charAt(0)}
                      </div>
                    )}
                  </div>
                  <span className="text-sm font-semibold text-slate-300 block">
                    {user?.name} (Você)
                  </span>
                  <span className="text-xs text-slate-500 block mt-1">
                    {cameraError ? 'Câmera sem permissão ou indisponível no dispositivo' : 'Câmera pausada'}
                  </span>
                </div>
              )}

              <div className="absolute bottom-3 left-3 bg-slate-950/70 backdrop-blur-xs px-2.5 py-1 rounded text-[11px] text-slate-300 flex items-center gap-2">
                <span>Você ({isProfessional ? 'Especialista' : 'Paciente'})</span>
                {!micActive && <MicOff className="w-3 h-3 text-red-400" />}
              </div>
            </div>
          </div>

          {/* Floating Call Control Bar */}
          <div className="absolute bottom-6 flex items-center gap-3 bg-slate-900/90 backdrop-blur-md border border-slate-800 py-2 px-5 rounded-full shadow-2xl">
            <button
              onClick={toggleMic}
              className={`p-3 rounded-full transition-colors ${
                micActive
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  : 'bg-red-600 hover:bg-red-700 text-white'
              }`}
              title={micActive ? 'Silenciar Microfone' : 'Ativar Microfone'}
            >
              {micActive ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
            </button>

            <button
              onClick={toggleVideo}
              className={`p-3 rounded-full transition-colors ${
                videoActive
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  : 'bg-red-600 hover:bg-red-700 text-white'
              }`}
              title={videoActive ? 'Desligar Câmera' : 'Ligar Câmera'}
            >
              {videoActive ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
            </button>

            <button
              onClick={() => setChatOpen(!chatOpen)}
              className={`p-3 rounded-full transition-colors ${
                chatOpen
                  ? 'bg-teal-700 hover:bg-teal-800 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
              }`}
              title="Chat da Consulta"
            >
              <MessageSquare className="w-5 h-5" />
            </button>

            {isProfessional && (
              <button
                onClick={() => setNotesOpen(!notesOpen)}
                className={`p-3 rounded-full transition-colors ${
                  notesOpen
                    ? 'bg-amber-600 hover:bg-amber-700 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                }`}
                title="Anotações Imediatas da Sessão"
              >
                <FileEdit className="w-5 h-5" />
              </button>
            )}

            <button
              onClick={handleEndSession}
              className="p-3 rounded-full bg-red-600 hover:bg-red-700 text-white transition-colors"
              title={isProfessional ? 'Encerrar Consulta' : 'Sair da Sala'}
            >
              <PhoneOff className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Right Sidebar: Chat or Professional In-Session Notes */}
        {(chatOpen || notesOpen) && (
          <div className="w-80 md:w-96 border-l border-slate-800 bg-slate-900 flex flex-col shrink-0">
            <div className="flex border-b border-slate-800 text-xs font-semibold">
              <button
                onClick={() => {
                  setChatOpen(true);
                  setNotesOpen(false);
                }}
                className={`flex-1 py-3 text-center transition-colors ${
                  chatOpen ? 'border-b-2 border-teal-500 text-white bg-slate-800/40' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Chat da Sessão ({messages.length})
              </button>
              {isProfessional && (
                <button
                  onClick={() => {
                    setNotesOpen(true);
                    setChatOpen(false);
                  }}
                  className={`flex-1 py-3 text-center transition-colors ${
                    notesOpen ? 'border-b-2 border-amber-500 text-white bg-slate-800/40' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Anotações da Sessão
                </button>
              )}
            </div>

            {chatOpen && (
              <>
                <div
                  ref={chatScrollRef}
                  className="flex-1 p-4 space-y-3 overflow-y-auto text-xs"
                >
                  {messages.length === 0 ? (
                    <p className="text-center text-slate-500 py-10">
                      Nenhuma mensagem enviada. Use o chat para compartilhar materiais, links ou anotações durante a sessão.
                    </p>
                  ) : (
                    messages.map(msg => {
                      const isMe = msg.senderId === user?.id;
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                        >
                          <span className="text-[10px] text-slate-400 mb-1">
                            {msg.senderName} · {formatMsgTime(msg.timestamp)}
                          </span>
                          <div
                            className={`p-2.5 rounded-xl max-w-[85%] leading-relaxed ${
                              isMe
                                ? 'bg-teal-700 text-white rounded-br-none'
                                : 'bg-slate-800 text-slate-200 rounded-bl-none'
                            }`}
                          >
                            {msg.text}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <form onSubmit={handleSendMessage} className="p-3 border-t border-slate-800 flex gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    placeholder="Digite uma mensagem..."
                    className="flex-1 px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-teal-500"
                  />
                  <button
                    type="submit"
                    className="p-2 bg-teal-700 hover:bg-teal-800 text-white rounded-lg transition-colors"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </>
            )}

            {notesOpen && isProfessional && (
              <div className="flex-1 p-4 flex flex-col text-xs">
                <div className="mb-2">
                  <span className="font-bold text-slate-200 block">
                    Bloco de Anotações da Sessão
                  </span>
                  <span className="text-[11px] text-slate-400 block">
                    Estas anotações serão automaticamente anexadas ao registro / prontuário do paciente.
                  </span>
                </div>

                {notesSaved && (
                  <div className="mb-2 p-2 bg-emerald-950/60 border border-emerald-800 text-emerald-300 rounded text-[11px] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Anotação gravada com sucesso no prontuário!</span>
                  </div>
                )}

                <textarea
                  value={sessionNotes}
                  onChange={e => setSessionNotes(e.target.value)}
                  placeholder="Registre evolução funcional, escala de dor (EVA), amplitude de movimento, exercícios prescritos ou condutas..."
                  className="flex-1 p-3 bg-slate-800 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-amber-500 font-sans resize-none leading-relaxed"
                />

                <button
                  type="button"
                  onClick={handleSaveNotes}
                  className="mt-3 py-2 px-3 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-lg transition-colors text-xs"
                >
                  Salvar no Prontuário
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
