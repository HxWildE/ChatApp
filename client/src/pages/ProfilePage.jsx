import { useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import assets from '../assets/assets';
import { AuthContext } from '../../context/AuthContext.jsx';
import { ThemeContext } from '../../context/ThemeContext.jsx';

const ProfilePage = () => {
  const { 
    authUser, 
    updateProfile, 
    sessions, 
    isFetchingSessions, 
    fetchSessions, 
    revokeSession, 
    logoutAllSessions 
  } = useContext(AuthContext);

  const [selectedImg, setSelectedImg] = useState(null);
  const navigate = useNavigate();
  const [name, setName] = useState(authUser?.fullName || '');
  const [bio, setBio] = useState(authUser?.bio || '');

  const { font, setFont } = useContext(ThemeContext);
  const fonts = ['Inter', 'Roboto', 'Poppins', 'System'];

  useEffect(() => {
    fetchSessions();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!selectedImg) {
      await updateProfile({ fullName: name, bio });
      navigate('/');
      return;
    }

    if (selectedImg.type && !selectedImg.type.startsWith('image/')) {
      toast.error('Selected file must be an image (PNG, JPG, WebP).');
      return;
    }

    if (selectedImg.size > 5 * 1024 * 1024) {
      toast.error('Avatar image too large. Maximum size is 3.5MB.');
      return;
    }

    const reader = new FileReader();
    reader.readAsDataURL(selectedImg);
    reader.onload = async () => {
      const base64Image = reader.result;
      await updateProfile({ profilePic: base64Image, fullName: name, bio });
      navigate('/');
    };
  };

  const formatLastActive = (dateString) => {
    if (!dateString) return 'Just now';
    const date = new Date(dateString);
    const now = new Date();
    const diffSecs = Math.floor((now - date) / 1000);
    if (diffSecs < 60) return 'Active just now';
    if (diffSecs < 3600) return `Active ${Math.floor(diffSecs / 60)}m ago`;
    if (diffSecs < 86400) return `Active ${Math.floor(diffSecs / 3600)}h ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className='min-h-screen bg-slate-950 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black flex items-center justify-center p-4 py-8'>
      <div className='w-full max-w-2xl bg-slate-900/60 backdrop-blur-2xl text-slate-200 
      border border-slate-800/50 flex flex-col items-center justify-center
      rounded-3xl shadow-2xl overflow-hidden relative'>
        
        {/* Top decorative gradient */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500"></div>

        {/* Header */}
        <div className='w-full p-8 pb-4 flex justify-between items-center border-b border-slate-800/50'>
          <h2 className='text-2xl font-semibold tracking-tight'>Edit Profile & Settings</h2>
          <button onClick={() => navigate('/')} className="text-slate-400 hover:text-white transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className='flex flex-col gap-6 p-8 w-full'>
          <div className='flex flex-col sm:flex-row gap-8 items-center sm:items-start'>
            {/* Avatar Section */}
            <div className='flex flex-col items-center gap-4'>
              <div className='relative group'>
                <img 
                  className='w-32 h-32 aspect-square rounded-full object-cover border-4 border-slate-800 shadow-xl transition-transform group-hover:scale-105' 
                  src={selectedImg ? URL.createObjectURL(selectedImg) : (authUser?.profilePic || assets.avatar_icon)} 
                  alt='Profile Preview' 
                />
                <label htmlFor='avatar' className='absolute bottom-0 right-0 bg-blue-600 hover:bg-blue-500 text-white p-2 rounded-full cursor-pointer shadow-lg transition-colors'>
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M4 5a2 2 0 00-2 2v8a2 2 0 002 2h12a2 2 0 002-2V7a2 2 0 00-2-2h-1.586a1 1 0 01-.707-.293l-1.414-1.414A1 1 0 0011.586 3H8.414a1 1 0 00-.707.293L6.293 4.707A1 1 0 015.586 5H4zm6 9a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
                  </svg>
                  <input onChange={(e) => setSelectedImg(e.target.files[0])} type='file' id='avatar' accept='.png, .jpg, .jpeg, .webp' hidden />
                </label>
              </div>
              <span className='text-xs text-slate-400 font-medium uppercase tracking-wider'>Profile Photo</span>
            </div>

            {/* Inputs Section */}
            <div className='flex flex-col gap-4 w-full'>
              <div className='space-y-1'>
                <label className='text-xs text-slate-400 font-medium uppercase tracking-wider ml-1'>Full Name</label>
                <input 
                  onChange={(e) => setName(e.target.value)} 
                  value={name}
                  type='text' 
                  required 
                  placeholder='Your Name' 
                  className='w-full p-3.5 bg-slate-950/50 border border-slate-700/50 rounded-xl text-slate-100 placeholder-slate-600
                  focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all'
                />
              </div>

              <div className='space-y-1'>
                <label className='text-xs text-slate-400 font-medium uppercase tracking-wider ml-1'>Bio</label>
                <textarea 
                  onChange={(e) => setBio(e.target.value)} 
                  value={bio}
                  className='w-full p-3.5 bg-slate-950/50 border border-slate-700/50 rounded-xl text-slate-100 placeholder-slate-600
                  focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all resize-none'
                  placeholder='Write something about yourself...' 
                  required 
                  rows={3}
                />
              </div>
            </div>
          </div>

          <hr className='border-slate-800/50 my-2' />

          {/* Appearance Section */}
          <div className="flex flex-col gap-3">
            <h3 className='text-xs text-slate-400 font-medium uppercase tracking-wider ml-1'>App Font</h3>
            <div className='grid grid-cols-2 sm:grid-cols-4 gap-3'>
              {fonts.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFont(f)}
                  style={{ fontFamily: f === 'System' ? 'system-ui, sans-serif' : `"${f}", sans-serif` }}
                  className={`py-3 px-4 rounded-xl text-sm transition-all duration-200 border ${
                    font === f 
                      ? 'bg-blue-600/20 border-blue-500 text-blue-400 shadow-[0_0_15px_rgba(59,130,246,0.1)]' 
                      : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <button 
            type='submit' 
            className='w-full py-3.5 mt-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 transition-all text-white rounded-xl shadow-[0_0_20px_rgba(79,70,229,0.3)] font-medium active:scale-[0.98]'
          >
            Save Changes
          </button>
        </form>

        {/* ------------------------------------------------------------------ */}
        {/* Active Connected Sessions & Multi-Device Security Section */}
        {/* ------------------------------------------------------------------ */}
        <div className='w-full border-t border-slate-800/60 p-8 flex flex-col gap-5 bg-slate-950/40'>
          <div className='flex justify-between items-center'>
            <div className='flex flex-col'>
              <h3 className='text-sm font-semibold tracking-wide text-slate-200 flex items-center gap-2'>
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                Active Devices & Sessions
              </h3>
              <p className='text-xs text-slate-400 mt-0.5'>
                Manage your authenticated sessions across browsers and devices.
              </p>
            </div>

            {sessions && sessions.length > 1 && (
              <button
                type='button'
                onClick={logoutAllSessions}
                className='text-xs px-3 py-1.5 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10 hover:border-red-500/50 transition-all font-medium'
              >
                Log Out All Devices
              </button>
            )}
          </div>

          {isFetchingSessions ? (
            <div className='flex items-center justify-center py-6 text-xs text-slate-500 gap-2'>
              <div className='w-4 h-4 border-2 border-slate-700 border-t-blue-500 rounded-full animate-spin'></div>
              Loading active sessions...
            </div>
          ) : sessions && sessions.length > 0 ? (
            <div className='flex flex-col gap-3'>
              {sessions.map((sess) => (
                <div 
                  key={sess._id} 
                  className={`flex items-center justify-between p-3.5 rounded-xl border transition-all ${
                    sess.isCurrent 
                      ? 'bg-blue-950/20 border-blue-500/40 text-slate-200' 
                      : 'bg-slate-950/30 border-slate-800/60 text-slate-400'
                  }`}
                >
                  <div className='flex items-center gap-3.5'>
                    {/* Device Icon */}
                    <div className={`p-2.5 rounded-lg ${sess.isCurrent ? 'bg-blue-600/20 text-blue-400' : 'bg-slate-800/50 text-slate-400'}`}>
                      {sess.deviceInfo?.deviceType === 'Mobile' ? (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                        </svg>
                      ) : sess.deviceInfo?.deviceType === 'Tablet' ? (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 18h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                        </svg>
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                      )}
                    </div>

                    {/* Device Details */}
                    <div className='flex flex-col'>
                      <div className='flex items-center gap-2'>
                        <span className='text-sm font-medium text-slate-200'>
                          {sess.deviceInfo?.browser || 'Browser'} on {sess.deviceInfo?.os || 'Device'}
                        </span>
                        {sess.isCurrent && (
                          <span className='text-[10px] uppercase tracking-wider font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full'>
                            This Device
                          </span>
                        )}
                      </div>
                      <div className='flex items-center gap-2 text-xs text-slate-500 mt-0.5'>
                        <span>IP: {sess.ipAddress}</span>
                        <span>•</span>
                        <span>{formatLastActive(sess.lastActive)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Revoke Button */}
                  {!sess.isCurrent && (
                    <button
                      type='button'
                      onClick={() => revokeSession(sess._id)}
                      className='text-xs px-3 py-1.5 rounded-lg border border-slate-700 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400 transition-all text-slate-400 font-medium'
                    >
                      Revoke
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className='text-xs text-slate-500 italic'>No other active sessions found.</p>
          )}
        </div>

      </div>
    </div>
  );
};

export default ProfilePage;