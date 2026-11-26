
import { useContext, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import assets from '../assets/assets'
import { formatMessageTime, optimizeImageUrl } from '../lib/utils';
import { ChatContext } from '../../context/chatContext';
import { AuthContext } from '../../context/AuthContext';
import toast from 'react-hot-toast';


const ChatContainer = () => {
 
  const { messages , selectedUser, setSelectedUser , 
    sendMessage , getMessages, aiSuggestionsEnabled} = useContext(ChatContext)


  const {authUser , onlineUsers, socket, axios} = useContext(AuthContext)
  const navigate = useNavigate();
   
 const scrollEnd = useRef()
 const typingTimeoutRef = useRef(null)
 const receiverTypingTimeoutRef = useRef(null)
 const lastTypingEmitRef = useRef(0)

 const [input , setInput] = useState('');
 const [isTyping, setIsTyping] = useState(false);

 const [page, setPage] = useState(1);
 const [hasMore, setHasMore] = useState(false);
 const [isLoadingOlder, setIsLoadingOlder] = useState(false);
 const [smartReplies, setSmartReplies] = useState([]);
 const [isLoadingReplies, setIsLoadingReplies] = useState(false);

 const handleSelectReply = (replyText) => {
   setInput(replyText);
   setSmartReplies([]);
 };

 const handleInputChange = (e) => {
  const value = e.target.value;
  setInput(value);

  if (!socket || !selectedUser?._id) return;

  if (value.trim() !== '') {
    const now = Date.now();
    // Throttle outbound typing events so we don't spam the socket on every single letter
    if (now - lastTypingEmitRef.current > 1200) {
      socket.emit("typing", { receiverId: selectedUser._id });
      lastTypingEmitRef.current = now;
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("stopTyping", { receiverId: selectedUser._id });
      lastTypingEmitRef.current = 0;
    }, 2000);
  } else {
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    socket.emit("stopTyping", { receiverId: selectedUser._id });
    lastTypingEmitRef.current = 0;
  }
 };

 const handleInputBlur = () => {
  if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
  if (socket && selectedUser?._id) {
    socket.emit("stopTyping", { receiverId: selectedUser._id });
    lastTypingEmitRef.current = 0;
  }
 };

 const handleSendMessage = async (e) =>{
  if (e) e.preventDefault();
  if(input.trim() === "") return;
  if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
  lastTypingEmitRef.current = 0;
  // Manually clear typing state immediately
  socket?.emit("stopTyping", { receiverId: selectedUser._id });
  const textToSend = input.trim();
  setInput("");
  setSmartReplies([]);
  await sendMessage({text : textToSend});
 }


 // Helper: Client-side image compression (drops massive iPhone/Android 12MB photos to ~200KB in 50ms)
 const compressImage = (file) => {
   return new Promise((resolve) => {
     const reader = new FileReader();
     reader.onload = (event) => {
       const img = new Image();
       img.onload = () => {
         const maxDim = 1200;
         let width = img.width;
         let height = img.height;
         if (width > maxDim || height > maxDim) {
           if (width > height) {
             height = Math.round((height * maxDim) / width);
             width = maxDim;
           } else {
             width = Math.round((width * maxDim) / height);
             height = maxDim;
           }
         }
         const canvas = document.createElement("canvas");
         canvas.width = width;
         canvas.height = height;
         const ctx = canvas.getContext("2d");
         ctx.drawImage(img, 0, 0, width, height);
         resolve(canvas.toDataURL("image/jpeg", 0.75));
       };
       img.onerror = () => resolve(event.target.result); // Fallback to raw if canvas fails
       img.src = event.target.result;
     };
     reader.readAsDataURL(file);
   });
 };

 // Handle Sending an image with instant compression & loading feedback
 const handleSendImage = async (e) => {
   const file = e.target.files[0];
   if (!file) return;

   // Safety guardrail: Verify MIME type
   if (!file.type.startsWith("image/")) {
     toast.error("Selected file must be an image (JPEG, PNG, WebP, HEIC).");
     e.target.value = "";
     return;
   }

   // Safety guardrail: Warn if uncompressed raw file exceeds 20MB
   if (file.size > 20 * 1024 * 1024) {
     toast.error("Image is too large (>20MB). Please select a smaller photo.");
     e.target.value = "";
     return;
   }

   const toastId = toast.loading("Compressing & sending image...");
   try {
     const compressedDataUrl = await compressImage(file);
     await sendMessage({ image: compressedDataUrl });
     toast.success("Image sent!", { id: toastId });
   } catch (err) {
     toast.error("Failed to send image: " + (err.response?.data?.message || err.message), { id: toastId });
   } finally {
     e.target.value = "";
   }
 };


  useEffect(() => {
      if(selectedUser){
        setPage(1);
        setHasMore(false);
        getMessages(selectedUser._id, 1).then(pagination => {
          if (pagination) setHasMore(pagination.hasMore);
        });
        setIsTyping(false);
      }
  },[selectedUser])

  const handleLoadOlder = async () => {
    setIsLoadingOlder(true);
    const nextPage = page + 1;
    const pagination = await getMessages(selectedUser._id, nextPage);
    if (pagination) {
        setPage(pagination.page);
        setHasMore(pagination.hasMore);
    }
    setIsLoadingOlder(false);
  };

  // Always reset typing state and notify previous user when switching chats or unmounting
  useEffect(() => {
    setIsTyping(false);
    if (receiverTypingTimeoutRef.current) clearTimeout(receiverTypingTimeoutRef.current);

    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (socket && selectedUser?._id) {
        socket.emit("stopTyping", { receiverId: selectedUser._id });
        lastTypingEmitRef.current = 0;
      }
    };
  }, [selectedUser?._id]);

  useEffect(() => {
    if (!socket || !selectedUser?._id) {
      setIsTyping(false);
      return;
    }

    const handleUserTyping = ({ senderId }) => {
      // Strict guard: ensure senderId exists and matches currently viewed friend
      if (senderId && selectedUser?._id && String(senderId) === String(selectedUser._id)) {
        setIsTyping(true);

        // Auto-expire after 3 seconds: guarantees typing indicator NEVER lingers
        // even if sender locks phone, closes tab, or drops packets!
        if (receiverTypingTimeoutRef.current) clearTimeout(receiverTypingTimeoutRef.current);
        receiverTypingTimeoutRef.current = setTimeout(() => {
          setIsTyping(false);
        }, 3000);
      }
    };

    const handleUserStopTyping = ({ senderId }) => {
      if (senderId && selectedUser?._id && String(senderId) === String(selectedUser._id)) {
        if (receiverTypingTimeoutRef.current) clearTimeout(receiverTypingTimeoutRef.current);
        setIsTyping(false);
      }
    };

    socket.on("typing", handleUserTyping);
    socket.on("stopTyping", handleUserStopTyping);

    return () => {
      if (receiverTypingTimeoutRef.current) clearTimeout(receiverTypingTimeoutRef.current);
      socket.off("typing", handleUserTyping);
      socket.off("stopTyping", handleUserStopTyping);
    };
  }, [socket, selectedUser?._id]);

  useEffect(()=>{
  if(scrollEnd.current){
      scrollEnd.current?.scrollIntoView({behavior:'auto'})
   } 
},[messages, isTyping]);

  // Fetch AI Smart Replies whenever messages change or a friend is selected
  useEffect(() => {
    if (!selectedUser || !aiSuggestionsEnabled) {
      setSmartReplies([]);
      return;
    }

    // Only generate replies if the latest message was sent by the friend
    if (messages && messages.length > 0) {
      const lastMsg = messages[messages.length - 1];
      const isFriendLast = String(lastMsg.senderId) === String(selectedUser._id);
      if (!isFriendLast) {
        setSmartReplies([]);
        return;
      }
    }

    const controller = new AbortController();

    const fetchReplies = async () => {
      setIsLoadingReplies(true);
      try {
        const { data } = await axios.get(`/api/ai/smart-replies/${selectedUser._id}`, {
          signal: controller.signal
        });
        if (data?.success && Array.isArray(data.suggestions)) {
          setSmartReplies(data.suggestions);
        } else {
          setSmartReplies([]);
        }
      } catch (err) {
        if (err.name !== 'CanceledError' && err.code !== 'ERR_CANCELED') {
          // Graceful fallback: keep chat unblocked
          setSmartReplies([]);
        }
      } finally {
        setIsLoadingReplies(false);
      }
    };

    fetchReplies();

    return () => {
      controller.abort();
    };
  }, [selectedUser?._id, messages.length, aiSuggestionsEnabled]);

 
  const isOnline = onlineUsers.includes(String(selectedUser?._id));

  return selectedUser ? (
    <div className='relative h-full flex flex-col min-h-0 min-w-0'>
      <div className = 'flex items-center gap-3 py-3.5 mx-4 border-b border-slate-800/80'>
      
        <div className="relative shrink-0">
          <img src={selectedUser.profilePic || assets.avatar_icon} alt="" className="w-9 h-9 rounded-full object-cover border border-slate-700"/>
          {isOnline && (
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-slate-900 rounded-full" title="Online"></span>
          )}
        </div>

        <div className='flex-1 flex flex-col justify-center min-w-0'>
          <p className='text-sm font-semibold text-slate-100 truncate'>
            {selectedUser.fullName}
          </p>
          <span className="text-[11px] leading-tight">
            {isTyping ? (
              <span className="text-emerald-400 font-medium animate-pulse">typing...</span>
            ) : isOnline ? (
              <span className="text-emerald-400 font-medium">Online</span>
            ) : (
              <span className="text-slate-500">Offline</span>
            )}
          </span>
        </div>

        <img onClick={()=>setSelectedUser(null)} src={assets.menu_icon} 
        alt="" className='md:hidden max-w-7 cursor-pointer'/>
        <img src={assets.help_icon } alt="" 
        className='max-md:hidden max-w-5'/>
      
      </div>

      {/*chat area*/}

      <div className='flex-1 overflow-y-scroll p-3'>
        {hasMore && (
          <div className="flex justify-center my-4">
            <button 
              onClick={handleLoadOlder}
              disabled={isLoadingOlder}
              className="text-xs bg-slate-800 text-slate-300 py-1.5 px-4 rounded-full hover:bg-slate-700 disabled:opacity-50 transition-colors shadow-sm"
            >
              {isLoadingOlder ? "Loading..." : "Load Older Messages"}
            </button>
          </div>
        )}
        
        { messages.map((msg,index)=>{
          const isMe = msg.senderId === authUser?._id || String(msg.senderId) === String(authUser?._id);
          const isSeen = msg.status === 'seen' || msg.seen === true;
          const isDelivered = msg.status === 'delivered';
          const isSending = msg.status === 'sending';
          const isFailed = msg.status === 'failed';

          return (
          <div key={msg._id || index} className={`flex items-end gap-2 mb-2 ${isMe ? 'justify-end' : 'justify-start'}`}>
            
            {!isMe && (
               <img src={selectedUser?.profilePic || assets.avatar_icon} alt="" className='w-7 h-7 rounded-full object-cover flex-shrink-0 mb-1'/>
            )}

            <div className={`flex flex-col gap-1 max-w-[75%] ${isMe ? 'items-end' : 'items-start'}`}>
              { msg.image && (
                <div className="relative group max-w-[260px] min-h-[120px] rounded-xl overflow-hidden bg-slate-900 border border-slate-700/60 shadow-md">
                  <img 
                    src={optimizeImageUrl(msg.image)} 
                    alt="Chat attachment" 
                    loading="lazy"
                    className="w-full max-h-[300px] object-cover rounded-xl transition-transform duration-200 hover:scale-[1.02]"
                    onError={(e) => {
                      if (!e.target.dataset.fallbackTried) {
                        e.target.dataset.fallbackTried = "true";
                        e.target.src = msg.image.replace('/upload/', '/upload/f_auto,q_auto/').replace(/\.heic$/i, '.jpg');
                      }
                    }}
                  />
                </div>
              )}
              { msg.text && (
                <p className={`py-[6px] px-3.5 md:text-sm font-normal break-words whitespace-pre-wrap transition-colors duration-150
                  ${isMe 
                    ? isFailed
                      ? 'bg-red-950/80 border border-red-800/80 text-red-100 rounded-2xl rounded-br-sm'
                      : isSending
                        ? 'bg-blue-600/75 text-white/90 rounded-2xl rounded-br-sm'
                        : 'bg-blue-600 text-white rounded-2xl rounded-br-sm' 
                    : 'bg-[#27272a] text-zinc-100 rounded-2xl rounded-bl-sm'}`}>
                  {msg.text}
                </p>
              )}
              <div className="flex items-center gap-1 self-end mt-0.5">
                <span className='text-[10px] text-slate-500 font-medium'>{formatMessageTime(msg.createdAt)}</span>
                {isMe && (
                  <span className="inline-flex items-center select-none" title={isFailed ? 'Failed to send - Click to retry' : isSending ? 'Sending...' : isSeen ? 'Seen' : isDelivered ? 'Delivered' : 'Sent'}>
                    {isFailed ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          sendMessage(msg.retryData || { text: msg.text, image: msg.image }, msg._id);
                        }}
                        className="text-red-300 hover:text-white font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer bg-red-900/60 hover:bg-red-800 px-1.5 py-0.5 rounded transition-colors"
                        title="Failed to send. Click to retry"
                      >
                        <span>✕</span>
                        <span>Retry</span>
                      </button>
                    ) : isSending ? (
                      <span className="text-blue-300 text-[10px] animate-pulse" title="Sending...">🕒</span>
                    ) : isSeen ? (
                      <span className="text-sky-400 font-bold text-[12px] tracking-[-2px] leading-none" title="Seen">✓✓</span>
                    ) : isDelivered ? (
                      <span className="text-slate-400 font-bold text-[12px] tracking-[-2px] leading-none" title="Delivered">✓✓</span>
                    ) : (
                      <span className="text-slate-400 font-bold text-[12px] leading-none" title="Sent">✓</span>
                    )}
                  </span>
                )}
              </div>
            </div>

            {isMe && (
               <img src={authUser?.profilePic || assets.avatar_icon} alt="" className='w-7 h-7 rounded-full object-cover flex-shrink-0 mb-1'/>
            )}

          </div>
        );
      })}

      {isTyping && (
        <div className='flex items-center gap-2 justify-start mb-2 pl-1'>
          <img src={selectedUser.profilePic || assets.avatar_icon} alt="" className='w-7 h-7 rounded-full object-cover mb-1'/>
          <div className='bg-[#27272a] text-zinc-400 px-4 py-2 rounded-2xl rounded-bl-sm text-xs flex items-center gap-1'>
            <span>typing</span>
            <span className='animate-pulse'>...</span>
          </div>
        </div>
      )}

      <div ref={scrollEnd}></div>
    </div>

    {/* Smart Reply Suggestions Bar */}
    {aiSuggestionsEnabled && smartReplies.length > 0 && (

      <div className="px-4 py-2 bg-slate-900/95 backdrop-blur-md border-t border-slate-800/80 flex items-center gap-2 overflow-x-auto no-scrollbar animate-in fade-in slide-in-from-bottom-2 duration-200">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-400 shrink-0 select-none mr-1">
          <span className="text-sm">✨</span>
          <span className="hidden sm:inline">Smart Reply:</span>
        </div>
        
        <div className="flex items-center gap-2 flex-nowrap">
          {smartReplies.map((reply, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSelectReply(reply)}
              className="text-xs font-medium bg-slate-800/90 hover:bg-sky-600 hover:text-white text-slate-200 px-3.5 py-1.5 rounded-full border border-slate-700/70 hover:border-sky-500 shadow-sm transition-all duration-150 transform hover:scale-105 active:scale-95 whitespace-nowrap flex items-center gap-1 cursor-pointer"
            >
              {reply}
            </button>
          ))}
        </div>

        {/* Dismiss button */}
        <button
          type="button"
          onClick={() => setSmartReplies([])}
          className="ml-auto text-slate-500 hover:text-slate-300 p-1 text-xs shrink-0 transition-colors cursor-pointer"
          title="Dismiss suggestions"
        >
          ✕
        </button>
      </div>
    )}

{/* bottomarea */}
    <div className='flex items-center gap-2 p-3 bg-slate-900'>
      <div className='flex-1 flex items-center bg-[#18181b] px-4 rounded-full focus-within:ring-1 focus-within:ring-blue-500 transition-shadow'>  
        
        <input onChange={handleInputChange} onBlur={handleInputBlur} value={input}
        onKeyDown={(e) => e.key === "Enter" ? handleSendMessage(e) : null}
        type="text" placeholder='Type a message...'
          className='flex-1 text-sm py-2.5 px-1 border-none bg-transparent text-slate-100 
          placeholder-slate-500 outline-none font-normal'/>
        <input onChange={handleSendImage} type="file" id='image' accept='image/*' hidden />

        <label htmlFor="image" className="hover:opacity-80 transition-opacity">
          <img src={assets.gallery_icon} alt="Upload" className="w-5 cursor-pointer opacity-70 hover:opacity-100"/>
        </label>
      </div>
      <button onClick={handleSendMessage} className="p-2.5 bg-black hover:bg-[#111] border border-slate-800 transition-colors rounded-full flex items-center justify-center flex-shrink-0 group">
         <img src={assets.send_button} alt="Send" className="w-5 h-5 invert sepia saturate-[3] hue-rotate-[60deg] opacity-90 group-hover:opacity-100 transition-opacity" />
      </button>
    </div>
  </div>

  ) : (
    <div className='flex flex-col items-center justify-center h-full gap-3 text-slate-400 bg-slate-950 max-md:hidden p-6 text-center'>
      <div className='w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center shadow-lg'>
        <img src={assets.logo} alt="Nexus" className="w-10 h-10 rounded-full object-cover opacity-80" />
      </div>
      <h2 className='text-lg font-bold text-slate-200 tracking-wide'>
        Welcome to Nexus Chat
      </h2>
      <p className='text-xs text-slate-500 max-w-sm leading-relaxed'>
        Select a friend from the left sidebar to start messaging, or discover new connections.
      </p>
      <button
        onClick={() => navigate('/explore')}
        className='mt-2 py-2 px-5 bg-white hover:bg-slate-200 text-black rounded-xl text-xs font-bold transition duration-150 shadow-md flex items-center gap-2'
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
        </svg>
        Find New Friends
      </button>
    </div>
  )
}


export default ChatContainer