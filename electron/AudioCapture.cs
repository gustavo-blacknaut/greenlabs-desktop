using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Net;
using System.Runtime.InteropServices;
using System.Threading;

namespace GreenLabsAudio {

    [StructLayout(LayoutKind.Sequential)]
    public struct AUDCLNT_PROCESS_LOOPBACK_PARAMS {
        public uint TargetProcessId;
        public int ProcessLoopbackMode; // 0 = INCLUDE_TARGET_PROCESS_TREE, 1 = EXCLUDE_TARGET_PROCESS_TREE
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct AUDIOCLIENT_ACTIVATION_PARAMS {
        public int ActivationType; // 1 = AUDIOCLIENT_ACTIVATION_TYPE_PROCESS_LOOPBACK
        public AUDCLNT_PROCESS_LOOPBACK_PARAMS ProcessLoopbackParams;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct BLOB {
        public uint cbSize;
        public IntPtr pBlobData;
    }

    [StructLayout(LayoutKind.Explicit)]
    public struct PROPVARIANT_SAFE {
        [FieldOffset(0)] public ushort vt;
        [FieldOffset(8)] public BLOB blob;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct PROCESSENTRY32 {
        public uint dwSize;
        public uint cntUsage;
        public uint th32ProcessID;
        public IntPtr th32DefaultHeapID;
        public uint th32ModuleID;
        public uint cntThreads;
        public uint th32ParentProcessID;
        public int pcPriClassBase;
        public uint dwFlags;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)]
        public string szExeFile;
    }

    [Guid("72A22D78-CDE4-431D-B8CC-843A71199B6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IActivateAudioInterfaceAsyncOperation {
        [PreserveSig] int GetActivateResult(out int activateResult, [MarshalAs(UnmanagedType.IUnknown)] out object activatedInterface);
    }

    // GetDevicePeriod must stay: dropping it shifts every later vtable slot.
    [Guid("1CB9AD4C-DBFA-4C32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IAudioClient {
        [PreserveSig] int Initialize(int shareMode, int streamFlags, long bufferDuration, long periodicity, IntPtr waveFormat, ref Guid sessionGuid);
        [PreserveSig] int GetBufferSize(out uint bufferSize);
        [PreserveSig] int GetStreamLatency(out long latency);
        [PreserveSig] int GetCurrentPadding(out uint padding);
        [PreserveSig] int IsFormatSupported(int shareMode, IntPtr fmt, out IntPtr closest);
        [PreserveSig] int GetMixFormat(out IntPtr fmt);
        [PreserveSig] int GetDevicePeriod(out long defaultPeriod, out long minimumPeriod);
        [PreserveSig] int Start();
        [PreserveSig] int Stop();
        [PreserveSig] int Reset();
        [PreserveSig] int SetEventHandle(IntPtr handle);
        [PreserveSig] int GetService(ref Guid iid, [MarshalAs(UnmanagedType.IUnknown)] out object o);
    }

    [Guid("C8ADBD64-E71E-48A0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IAudioCaptureClient {
        [PreserveSig] int GetBuffer(out IntPtr data, out uint frames, out uint flags, out ulong devPos, out ulong qpcPos);
        [PreserveSig] int ReleaseBuffer(uint frames);
        [PreserveSig] int GetNextPacketSize(out uint frames);
    }

    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    public class MMDeviceEnumeratorComObject { }

    [Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IMMDeviceCollection {
        [PreserveSig] int GetCount(out int count);
        [PreserveSig] int Item(int deviceIndex, out IMMDevice device);
    }

    [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IMMDeviceEnumerator {
        [PreserveSig] int EnumAudioEndpoints(int dataFlow, int stateMask, out IMMDeviceCollection devices);
        [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice endpoint);
    }

    [Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IMMDevice {
        [PreserveSig] int Activate(ref Guid id, int clsCtx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o);
    }

    [Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IAudioSessionManager2 {
        [PreserveSig] int Skip_GetAudioSessionControl();
        [PreserveSig] int Skip_GetSimpleAudioVolume();
        [PreserveSig] int GetSessionEnumerator(out IAudioSessionEnumerator e);
    }

    [Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IAudioSessionEnumerator {
        [PreserveSig] int GetCount(out int count);
        [PreserveSig] int GetSession(int index, [MarshalAs(UnmanagedType.IUnknown)] out object session);
    }

    [Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IAudioSessionControl2 {
        [PreserveSig] int GetState(out int state);
        [PreserveSig] int Skip_GetDisplayName();
        [PreserveSig] int Skip_SetDisplayName();
        [PreserveSig] int Skip_GetIconPath();
        [PreserveSig] int Skip_SetIconPath();
        [PreserveSig] int Skip_GetGroupingParam();
        [PreserveSig] int Skip_SetGroupingParam();
        [PreserveSig] int Skip_RegisterAudioSessionNotification();
        [PreserveSig] int Skip_UnregisterAudioSessionNotification();
        [PreserveSig] int GetSessionIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string id);
        [PreserveSig] int Skip_GetSessionInstanceIdentifier();
        [PreserveSig] int GetProcessId(out uint pid);
        [PreserveSig] int IsSystemSoundsSession();
    }

    // Raw COM object instead of a CCW: ActivateAudioInterfaceAsync needs an
    // agile handler, so QueryInterface answers IAgileObject itself.
    public class NativeHandler : IDisposable {
        delegate int QIFn(IntPtr self, ref Guid iid, out IntPtr ppv);
        delegate uint RefFn(IntPtr self);
        delegate int ActFn(IntPtr self, IntPtr op);

        static readonly Guid IID_IUnknown = new Guid("00000000-0000-0000-C000-000000000046");
        static readonly Guid IID_IAgileObject = new Guid("94EA2B94-E9CC-49E0-C0FF-EE64CA8F5B90");
        static readonly Guid IID_Handler = new Guid("41D949AB-9862-444A-80F6-C261334DA5EB");

        readonly QIFn _qi;
        readonly RefFn _addRef;
        readonly RefFn _release;
        readonly ActFn _act;
        IntPtr _vtbl, _obj;
        int _refs = 1;

        public ManualResetEvent Done = new ManualResetEvent(false);
        public int ActivateHr = -1;
        public object Activated;
        public IntPtr Ptr { get { return _obj; } }

        public NativeHandler() {
            _qi = QueryInterface;
            _addRef = AddRef;
            _release = Release;
            _act = ActivateCompleted;
            _vtbl = Marshal.AllocHGlobal(IntPtr.Size * 4);
            Marshal.WriteIntPtr(_vtbl, 0, Marshal.GetFunctionPointerForDelegate(_qi));
            Marshal.WriteIntPtr(_vtbl, IntPtr.Size, Marshal.GetFunctionPointerForDelegate(_addRef));
            Marshal.WriteIntPtr(_vtbl, IntPtr.Size * 2, Marshal.GetFunctionPointerForDelegate(_release));
            Marshal.WriteIntPtr(_vtbl, IntPtr.Size * 3, Marshal.GetFunctionPointerForDelegate(_act));
            _obj = Marshal.AllocHGlobal(IntPtr.Size);
            Marshal.WriteIntPtr(_obj, _vtbl);
        }

        int QueryInterface(IntPtr self, ref Guid iid, out IntPtr ppv) {
            if (iid == IID_IUnknown || iid == IID_Handler || iid == IID_IAgileObject) {
                ppv = self;
                Interlocked.Increment(ref _refs);
                return 0;
            }
            ppv = IntPtr.Zero;
            return unchecked((int)0x80004002);
        }

        uint AddRef(IntPtr self) { return (uint)Interlocked.Increment(ref _refs); }
        uint Release(IntPtr self) { return (uint)Interlocked.Decrement(ref _refs); }

        int ActivateCompleted(IntPtr self, IntPtr op) {
            try {
                var o = (IActivateAudioInterfaceAsyncOperation)Marshal.GetObjectForIUnknown(op);
                int hr;
                object iface;
                o.GetActivateResult(out hr, out iface);
                ActivateHr = hr;
                Activated = iface;
            } catch (Exception ex) {
                Server.Log("[handler] " + ex.Message);
            }
            Done.Set();
            return 0;
        }

        public void Dispose() {
            bool completed = false;
            try { completed = Done.WaitOne(0); } catch { }
            if (completed) {
                if (_obj != IntPtr.Zero) { Marshal.FreeHGlobal(_obj); _obj = IntPtr.Zero; }
                if (_vtbl != IntPtr.Zero) { Marshal.FreeHGlobal(_vtbl); _vtbl = IntPtr.Zero; }
            }
            try { Done.Close(); } catch { }
            GC.KeepAlive(_qi);
            GC.KeepAlive(_addRef);
            GC.KeepAlive(_release);
            GC.KeepAlive(_act);
        }
    }

    // Per-process-tree WASAPI INCLUDE loopback capture with a small ring buffer
    // so multiple processes can be mixed smoothly on a steady 10ms tick.
    public class ProcessLoopbackCapture : IDisposable {
        [DllImport("Mmdevapi.dll", ExactSpelling = true, PreserveSig = true)]
        static extern int ActivateAudioInterfaceAsync(
            [MarshalAs(UnmanagedType.LPWStr)] string path, ref Guid riid,
            IntPtr activationParams, IntPtr handler, out IntPtr op);

        [DllImport("kernel32.dll")] static extern IntPtr CreateEvent(IntPtr a, bool m, bool i, string n);
        [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);

        public const int SampleRate = 48000;
        public const int Channels = 2;
        public const int TickFrames = 480; // 10ms at 48kHz
        public const int TickSamples = TickFrames * Channels; // 960 float32 samples

        const int RingCapacity = (SampleRate / 5) * Channels;      // 200ms ring
        const int PrimeSamples = TickSamples * 2;                  // 20ms cushion eliminates boundary jitter
        const int MaxBufferedSamples = (SampleRate / 10) * Channels; // 100ms hard latency cap

        public readonly uint RootPid;
        public readonly string ProcessName;
        public volatile bool Faulted;

        IAudioClient _client;
        IAudioCaptureClient _capture;
        IntPtr _event = IntPtr.Zero;
        NativeHandler _handler;
        IntPtr _pAp = IntPtr.Zero, _pPv = IntPtr.Zero, _pFmt = IntPtr.Zero;
        bool _disposed;

        readonly float[] _ring = new float[RingCapacity];
        float[] _scratch;
        int _readPos;
        int _writePos;
        int _count;
        bool _primed;
        int _staleTicks;

        public ProcessLoopbackCapture(uint targetRootPid, string processName) {
            RootPid = targetRootPid;
            ProcessName = processName;

            var ap = new AUDIOCLIENT_ACTIVATION_PARAMS();
            ap.ActivationType = 1; // AUDIOCLIENT_ACTIVATION_TYPE_PROCESS_LOOPBACK
            ap.ProcessLoopbackParams.TargetProcessId = targetRootPid;
            ap.ProcessLoopbackParams.ProcessLoopbackMode = 0; // PROCESS_LOOPBACK_MODE_INCLUDE_TARGET_PROCESS_TREE

            _pAp = Marshal.AllocHGlobal(Marshal.SizeOf(ap));
            Marshal.StructureToPtr(ap, _pAp, false);

            var pv = new PROPVARIANT_SAFE();
            pv.vt = 65; // VT_BLOB
            pv.blob.cbSize = (uint)Marshal.SizeOf(ap);
            pv.blob.pBlobData = _pAp;
            int pvSize = Marshal.SizeOf(pv);
            _pPv = Marshal.AllocHGlobal(pvSize);
            for (int i = 0; i < pvSize; i++) Marshal.WriteByte(_pPv, i, 0);
            Marshal.StructureToPtr(pv, _pPv, false);

            _handler = new NativeHandler();
            Guid iid = typeof(IAudioClient).GUID;
            IntPtr op = IntPtr.Zero;
            int hr = ActivateAudioInterfaceAsync("VAD\\Process_Loopback", ref iid, _pPv, _handler.Ptr, out op);
            if (hr != 0) {
                Dispose();
                throw new Exception("ActivateAudioInterfaceAsync hr=0x" + hr.ToString("X8"));
            }
            bool ok = _handler.Done.WaitOne(4000);
            if (op != IntPtr.Zero) { try { Marshal.Release(op); } catch { } }
            if (!ok) {
                Dispose();
                throw new Exception("activation timed out");
            }
            if (_handler.ActivateHr != 0 || _handler.Activated == null) {
                int ahr = _handler.ActivateHr;
                Dispose();
                throw new Exception("activation hr=0x" + ahr.ToString("X8"));
            }
            _client = (IAudioClient)_handler.Activated;

            // Process loopback only accepts IEEE float32.
            _pFmt = Marshal.AllocHGlobal(18);
            Marshal.WriteInt16(_pFmt, 0, 3); // WAVE_FORMAT_IEEE_FLOAT
            Marshal.WriteInt16(_pFmt, 2, (short)Channels);
            Marshal.WriteInt32(_pFmt, 4, SampleRate);
            Marshal.WriteInt32(_pFmt, 8, SampleRate * Channels * 4);
            Marshal.WriteInt16(_pFmt, 12, (short)(Channels * 4));
            Marshal.WriteInt16(_pFmt, 14, 32);
            Marshal.WriteInt16(_pFmt, 16, 0);

            Guid ng = Guid.Empty;
            int flags = unchecked((int)0x00020000) | unchecked((int)0x00040000); // LOOPBACK | EVENTCALLBACK
            hr = _client.Initialize(0, flags, 200 * 10000L, 0, _pFmt, ref ng);
            if (hr != 0) {
                Dispose();
                throw new Exception("Initialize hr=0x" + hr.ToString("X8"));
            }

            _event = CreateEvent(IntPtr.Zero, false, false, null);
            _client.SetEventHandle(_event);

            Guid iidCap = typeof(IAudioCaptureClient).GUID;
            object oCap;
            hr = _client.GetService(ref iidCap, out oCap);
            if (hr != 0 || oCap == null) {
                Dispose();
                throw new Exception("GetService hr=0x" + hr.ToString("X8"));
            }
            _capture = (IAudioCaptureClient)oCap;

            hr = _client.Start();
            if (hr != 0) {
                Dispose();
                throw new Exception("Start hr=0x" + hr.ToString("X8"));
            }
        }

        void PushSamples(float[] src, int count) {
            for (int i = 0; i < count; i++) {
                _ring[_writePos] = src[i];
                _writePos++;
                if (_writePos == RingCapacity) _writePos = 0;
                if (_count < RingCapacity) {
                    _count++;
                } else {
                    _readPos++;
                    if (_readPos == RingCapacity) _readPos = 0;
                }
            }
        }

        void PushSilence(int count) {
            for (int i = 0; i < count; i++) {
                _ring[_writePos] = 0f;
                _writePos++;
                if (_writePos == RingCapacity) _writePos = 0;
                if (_count < RingCapacity) {
                    _count++;
                } else {
                    _readPos++;
                    if (_readPos == RingCapacity) _readPos = 0;
                }
            }
        }

        // Non-blocking drain of all ready WASAPI packets, then mixes up to
        // `sampleCount` floats additively into `mixBuf`.
        public void DrainAndMixInto(float[] mixBuf, int sampleCount) {
            if (_disposed || Faulted || _capture == null) return;

            bool gotPacket = false;
            try {
                uint packet = 0;
                int hr = _capture.GetNextPacketSize(out packet);
                if (hr < 0) {
                    Faulted = true;
                    return;
                }

                while (packet > 0) {
                    IntPtr pData;
                    uint frames, flags;
                    ulong dp, qp;
                    hr = _capture.GetBuffer(out pData, out frames, out flags, out dp, out qp);
                    if (hr == 0x08890001) break; // AUDCLNT_S_BUFFER_EMPTY
                    if (hr < 0) {
                        Faulted = true;
                        return;
                    }
                    try {
                        int n = (int)frames * Channels;
                        if (n > 0) {
                            // AUDCLNT_BUFFERFLAGS_SILENT = 0x2
                            bool isSilent = (pData == IntPtr.Zero) || ((flags & 2) != 0);
                            if (!isSilent) {
                                if (_scratch == null || _scratch.Length < n) _scratch = new float[n];
                                Marshal.Copy(pData, _scratch, 0, n);
                                PushSamples(_scratch, n);
                            } else {
                                PushSilence(n);
                            }
                            gotPacket = true;
                        }
                    } finally {
                        _capture.ReleaseBuffer(frames);
                    }

                    hr = _capture.GetNextPacketSize(out packet);
                    if (hr < 0) {
                        Faulted = true;
                        return;
                    }
                }
            } catch {
                Faulted = true;
                return;
            }

            if (_count > MaxBufferedSamples) {
                int drop = _count - PrimeSamples;
                _readPos = (_readPos + drop) % RingCapacity;
                _count -= drop;
            }

            if (!_primed) {
                if (_count >= PrimeSamples) {
                    _primed = true;
                    _staleTicks = 0;
                } else if (_count > 0 && !gotPacket) {
                    _staleTicks++;
                    if (_staleTicks >= 3) {
                        // Short sound finished playing; flush remaining tail.
                        _primed = true;
                        _staleTicks = 0;
                    }
                } else {
                    _staleTicks = 0;
                }
            }

            if (_primed) {
                int toRead = _count < sampleCount ? _count : sampleCount;
                for (int i = 0; i < toRead; i++) {
                    mixBuf[i] += _ring[_readPos];
                    _readPos++;
                    if (_readPos == RingCapacity) _readPos = 0;
                }
                _count -= toRead;
                if (_count == 0 && toRead < sampleCount) {
                    _primed = false;
                    _staleTicks = 0;
                }
            }
        }

        public void Dispose() {
            if (_disposed) return;
            _disposed = true;
            try { if (_client != null) _client.Stop(); } catch { }
            try { if (_capture != null) Marshal.ReleaseComObject(_capture); } catch { }
            try { if (_client != null) Marshal.ReleaseComObject(_client); } catch { }
            _capture = null;
            _client = null;
            try { if (_event != IntPtr.Zero) { CloseHandle(_event); _event = IntPtr.Zero; } } catch { }
            try { if (_handler != null) { _handler.Dispose(); _handler = null; } } catch { }
            if (_pFmt != IntPtr.Zero) { try { Marshal.FreeHGlobal(_pFmt); } catch { } _pFmt = IntPtr.Zero; }
            if (_pPv != IntPtr.Zero) { try { Marshal.FreeHGlobal(_pPv); } catch { } _pPv = IntPtr.Zero; }
            if (_pAp != IntPtr.Zero) { try { Marshal.FreeHGlobal(_pAp); } catch { } _pAp = IntPtr.Zero; }
        }
    }

    public class Server {
        [DllImport("kernel32.dll", SetLastError = true)]
        static extern IntPtr CreateToolhelp32Snapshot(uint dwFlags, uint th32ProcessID);

        [DllImport("kernel32.dll", EntryPoint = "Process32FirstW", CharSet = CharSet.Unicode, SetLastError = true)]
        static extern bool Process32First(IntPtr hSnapshot, ref PROCESSENTRY32 lppe);

        [DllImport("kernel32.dll", EntryPoint = "Process32NextW", CharSet = CharSet.Unicode, SetLastError = true)]
        static extern bool Process32Next(IntPtr hSnapshot, ref PROCESSENTRY32 lppe);

        [DllImport("kernel32.dll", SetLastError = true)]
        static extern bool CloseHandle(IntPtr hObject);

        [DllImport("winmm.dll")]
        static extern uint timeBeginPeriod(uint uPeriod);

        [DllImport("winmm.dll")]
        static extern uint timeEndPeriod(uint uPeriod);

        const uint TH32CS_SNAPPROCESS = 0x00000002;
        static readonly IntPtr INVALID_HANDLE_VALUE = new IntPtr(-1);

        static volatile bool _running = true;
        static int _currentPid;
        static uint _launcherGreenLabsPid;

        static bool _defaultWhitelist = false;
        static string[] _defaultTerms = new string[] { "discord" };

        // System/shell parent roots that must NEVER be captured via INCLUDE_TARGET_PROCESS_TREE,
        // because they are ancestors of user applications (including GreenLabs and Discord).
        static readonly HashSet<string> _shellAndSystemRoots = new HashSet<string>(StringComparer.OrdinalIgnoreCase) {
            "explorer", "svchost", "services", "wininit", "winlogon", "csrss", "smss",
            "lsass", "system", "idle", "dwm", "audiodg", "sihost", "runtimebroker",
            "taskhostw", "searchhost", "startmenuexperiencehost", "shellexperiencehost",
            "cmd", "powershell", "pwsh", "conhost", "windowsterminal", "wt", "dllhost"
        };

        public static void Log(string msg) {
            try { Console.WriteLine(msg); } catch { }
        }

        static string[] ParseAppList(string raw) {
            if (string.IsNullOrEmpty(raw)) return new string[0];
            var list = new List<string>();
            foreach (var part in raw.Split(new[] { ',' }, StringSplitOptions.RemoveEmptyEntries)) {
                string t = part.Trim().ToLowerInvariant();
                if (t.EndsWith(".exe")) t = t.Substring(0, t.Length - 4);
                if (t.Length > 0) list.Add(t);
            }
            return list.Distinct().ToArray();
        }

        static bool IsShellOrSystemRoot(string exeName) {
            if (string.IsNullOrEmpty(exeName)) return true;
            return _shellAndSystemRoots.Contains(exeName);
        }

        static string StripExe(string exeFile) {
            if (string.IsNullOrEmpty(exeFile)) return "";
            string lower = exeFile.Trim().ToLowerInvariant();
            if (lower.EndsWith(".exe")) lower = lower.Substring(0, lower.Length - 4);
            return lower;
        }

        // Fast (<1ms) Win32 snapshot of all running processes: parent map + exe names.
        static void SnapshotProcesses(
            out Dictionary<uint, uint> parents,
            out Dictionary<uint, string> exeNames,
            out HashSet<uint> alivePids
        ) {
            parents = new Dictionary<uint, uint>();
            exeNames = new Dictionary<uint, string>();
            alivePids = new HashSet<uint>();

            IntPtr snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
            if (snap == IntPtr.Zero || snap == INVALID_HANDLE_VALUE) return;
            try {
                var pe = new PROCESSENTRY32();
                pe.dwSize = (uint)Marshal.SizeOf(typeof(PROCESSENTRY32));
                if (Process32First(snap, ref pe)) {
                    do {
                        uint pid = pe.th32ProcessID;
                        alivePids.Add(pid);
                        parents[pid] = pe.th32ParentProcessID;
                        exeNames[pid] = StripExe(pe.szExeFile);
                    } while (Process32Next(snap, ref pe));
                }
            } finally {
                CloseHandle(snap);
            }
        }

        // Detects the Electron / GreenLabs host process that spawned AudioCapture.exe
        // so even a dev `electron.exe` running from an arbitrary directory is blocked.
        static void DetectLauncherGreenLabsPid() {
            Dictionary<uint, uint> parents;
            Dictionary<uint, string> exeNames;
            HashSet<uint> alive;
            SnapshotProcesses(out parents, out exeNames, out alive);

            uint cur = (uint)_currentPid;
            uint ppid;
            if (!parents.TryGetValue(cur, out ppid) || ppid == 0 || !alive.Contains(ppid)) return;

            string pName;
            exeNames.TryGetValue(ppid, out pName);
            pName = pName ?? "";

            if (pName == "electron" || pName.Contains("greenlabs")) {
                uint root = ppid;
                var guard = new HashSet<uint>();
                while (guard.Add(root)) {
                    uint nextParent;
                    if (!parents.TryGetValue(root, out nextParent) || nextParent == 0 || !alive.Contains(nextParent)) break;
                    string nextName;
                    exeNames.TryGetValue(nextParent, out nextName);
                    nextName = nextName ?? "";
                    if (nextName == "electron" || nextName.Contains("greenlabs")) {
                        root = nextParent;
                    } else {
                        break;
                    }
                }
                _launcherGreenLabsPid = root;
                Log("[guard] detected launcher GreenLabs root pid " + root + " (" + pName + ")");
            }
        }

        // Unconditionally identifies ANY GreenLabs process (installed, portable,
        // Electron dev host, or AudioCapture itself).
        static bool IsGreenLabsProcess(Process p) {
            if (p == null) return false;
            try {
                int id = p.Id;
                if (id == _currentPid) return true;
                if (_launcherGreenLabsPid != 0 && (uint)id == _launcherGreenLabsPid) return true;

                string name = "";
                try { name = p.ProcessName.ToLowerInvariant(); } catch { }
                if (name.Contains("greenlabs")) return true;

                try {
                    if (p.MainModule != null && !string.IsNullOrEmpty(p.MainModule.FileName)) {
                        if (p.MainModule.FileName.ToLowerInvariant().Contains("greenlabs")) return true;
                    }
                } catch { }

                try {
                    string title = p.MainWindowTitle;
                    if (!string.IsNullOrEmpty(title) && title.ToLowerInvariant().Contains("greenlabs")) return true;
                } catch { }
            } catch { }
            return false;
        }

        static bool MatchesAnyTerm(string text, string[] terms) {
            if (string.IsNullOrEmpty(text) || terms == null || terms.Length == 0) return false;
            string lower = text.ToLowerInvariant();
            for (int i = 0; i < terms.Length; i++) {
                string t = terms[i];
                if (!string.IsNullOrEmpty(t) && lower.Contains(t)) return true;
            }
            return false;
        }

        static bool ProcessMatchesTerms(Process p, string exeName, string[] terms) {
            if (terms == null || terms.Length == 0) return false;
            if (MatchesAnyTerm(exeName, terms)) return true;
            if (p != null) {
                try {
                    if (MatchesAnyTerm(p.ProcessName, terms)) return true;
                } catch { }
                try {
                    if (MatchesAnyTerm(p.MainWindowTitle, terms)) return true;
                } catch { }
            }
            return false;
        }

        // Enumerates non-expired audio sessions across all active render endpoints.
        static Dictionary<uint, string> EnumerateAudioSessions(HashSet<uint> alivePids) {
            var sessions = new Dictionary<uint, string>();
            try {
                var en = (IMMDeviceEnumerator)new MMDeviceEnumeratorComObject();
                var devicesToCheck = new List<IMMDevice>();

                IMMDeviceCollection col;
                if (en.EnumAudioEndpoints(0 /* eRender */, 1 /* DEVICE_STATE_ACTIVE */, out col) == 0 && col != null) {
                    int devCount = 0;
                    col.GetCount(out devCount);
                    for (int d = 0; d < devCount; d++) {
                        IMMDevice dev;
                        if (col.Item(d, out dev) == 0 && dev != null) devicesToCheck.Add(dev);
                    }
                    try { Marshal.ReleaseComObject(col); } catch { }
                }

                if (devicesToCheck.Count == 0) {
                    IMMDevice defDev;
                    if (en.GetDefaultAudioEndpoint(0, 1, out defDev) == 0 && defDev != null) {
                        devicesToCheck.Add(defDev);
                    }
                }

                Guid iidMgr = typeof(IAudioSessionManager2).GUID;
                foreach (var dev in devicesToCheck) {
                    try {
                        object oMgr;
                        if (dev.Activate(ref iidMgr, 23, IntPtr.Zero, out oMgr) != 0 || oMgr == null) continue;
                        var mgr = (IAudioSessionManager2)oMgr;
                        try {
                            IAudioSessionEnumerator se;
                            if (mgr.GetSessionEnumerator(out se) != 0 || se == null) continue;
                            try {
                                int count = 0;
                                se.GetCount(out count);
                                for (int i = 0; i < count; i++) {
                                    object oS = null;
                                    try {
                                        if (se.GetSession(i, out oS) != 0 || oS == null) continue;
                                        var c2 = oS as IAudioSessionControl2;
                                        if (c2 == null) continue;

                                        // Skip Windows System Sounds (PID 0).
                                        if (c2.IsSystemSoundsSession() == 0) continue;

                                        int state = 0;
                                        if (c2.GetState(out state) == 0 && state == 2) continue; // Expired

                                        uint pid = 0;
                                        if (c2.GetProcessId(out pid) != 0 || pid == 0) continue;
                                        if (!alivePids.Contains(pid)) continue;

                                        string sid = "";
                                        try { c2.GetSessionIdentifier(out sid); } catch { }
                                        sid = sid ?? "";

                                        if (!sessions.ContainsKey(pid)) {
                                            sessions[pid] = sid;
                                        }
                                    } catch {
                                    } finally {
                                        if (oS != null) { try { Marshal.ReleaseComObject(oS); } catch { } }
                                    }
                                }
                            } finally {
                                try { Marshal.ReleaseComObject(se); } catch { }
                            }
                        } finally {
                            try { Marshal.ReleaseComObject(mgr); } catch { }
                        }
                    } catch {
                    } finally {
                        try { Marshal.ReleaseComObject(dev); } catch { }
                    }
                }
                try { Marshal.ReleaseComObject(en); } catch { }
            } catch { }
            return sessions;
        }

        // Resolves the exact set of non-overlapping, safe process-tree root PIDs
        // to capture with PROCESS_LOOPBACK_MODE_INCLUDE_TARGET_PROCESS_TREE.
        static Dictionary<uint, string> ResolveTargetRootPids(bool isWhitelist, string[] filterTerms) {
            var result = new Dictionary<uint, string>();

            Dictionary<uint, uint> parents;
            Dictionary<uint, string> exeNames;
            HashSet<uint> alivePids;
            SnapshotProcesses(out parents, out exeNames, out alivePids);

            var sessions = EnumerateAudioSessions(alivePids);

            var greenLabsPids = new HashSet<uint>();
            var blockedPids = new HashSet<uint>();
            var whitelistSeedPids = new HashSet<uint>();

            var allProcs = Process.GetProcesses();
            try {
                foreach (var p in allProcs) {
                    try {
                        uint pid = (uint)p.Id;
                        string exe;
                        exeNames.TryGetValue(pid, out exe);
                        exe = exe ?? "";

                        if (IsGreenLabsProcess(p) || exe.Contains("greenlabs")) {
                            greenLabsPids.Add(pid);
                            blockedPids.Add(pid);
                            continue;
                        }

                        if (!isWhitelist) {
                            if (ProcessMatchesTerms(p, exe, filterTerms)) {
                                blockedPids.Add(pid);
                            }
                        } else {
                            if (!IsShellOrSystemRoot(exe) && ProcessMatchesTerms(p, exe, filterTerms)) {
                                whitelistSeedPids.Add(pid);
                            }
                        }
                    } catch { }
                }

                // Also inspect session identifiers (contains full device executable path).
                foreach (var kv in sessions) {
                    uint pid = kv.Key;
                    string sid = kv.Value ?? "";
                    if (sid.ToLowerInvariant().Contains("greenlabs")) {
                        greenLabsPids.Add(pid);
                        blockedPids.Add(pid);
                    } else if (!isWhitelist) {
                        if (MatchesAnyTerm(sid, filterTerms)) {
                            blockedPids.Add(pid);
                        }
                    } else {
                        string exe;
                        exeNames.TryGetValue(pid, out exe);
                        if (!IsShellOrSystemRoot(exe ?? "") && MatchesAnyTerm(sid, filterTerms)) {
                            whitelistSeedPids.Add(pid);
                        }
                    }
                }
            } finally {
                foreach (var p in allProcs) {
                    try { p.Dispose(); } catch { }
                }
            }

            // Propagate GreenLabs & blocked status DOWN to every descendant process
            // (e.g., Chromium AudioService utility subprocesses, renderers, helpers).
            foreach (uint pid in alivePids) {
                uint cur = pid;
                var guard = new HashSet<uint>();
                while (guard.Add(cur)) {
                    if (greenLabsPids.Contains(cur)) {
                        greenLabsPids.Add(pid);
                        blockedPids.Add(pid);
                        break;
                    }
                    if (blockedPids.Contains(cur)) {
                        blockedPids.Add(pid);
                        break;
                    }
                    uint ppid;
                    if (!parents.TryGetValue(cur, out ppid) || ppid == 0 || !alivePids.Contains(ppid)) break;
                    cur = ppid;
                }
            }

            // Propagate UP to ancestors: an ancestor of a blocked/GreenLabs process
            // MUST NEVER be captured with INCLUDE_TARGET_PROCESS_TREE, otherwise
            // its blocked descendant would leak into the capture!
            var greenLabsOrAncestor = new HashSet<uint>(greenLabsPids);
            foreach (uint pid in greenLabsPids) {
                uint cur = pid;
                var guard = new HashSet<uint>();
                while (guard.Add(cur)) {
                    uint ppid;
                    if (!parents.TryGetValue(cur, out ppid) || ppid == 0 || !alivePids.Contains(ppid)) break;
                    greenLabsOrAncestor.Add(ppid);
                    cur = ppid;
                }
            }

            var blockedOrAncestor = new HashSet<uint>(blockedPids);
            foreach (uint pid in blockedPids) {
                uint cur = pid;
                var guard = new HashSet<uint>();
                while (guard.Add(cur)) {
                    uint ppid;
                    if (!parents.TryGetValue(cur, out ppid) || ppid == 0 || !alivePids.Contains(ppid)) break;
                    blockedOrAncestor.Add(ppid);
                    cur = ppid;
                }
            }

            var candidateRoots = new HashSet<uint>();

            if (!isWhitelist) {
                // EXCLUDE MODE: capture every active/inactive audio session EXCEPT
                // GreenLabs, excluded apps, their descendants, and any ancestor of them.
                foreach (uint pid in sessions.Keys) {
                    if (blockedPids.Contains(pid) || blockedOrAncestor.Contains(pid)) continue;

                    string baseName;
                    exeNames.TryGetValue(pid, out baseName);
                    baseName = baseName ?? "";
                    if (IsShellOrSystemRoot(baseName)) continue;

                    // Climb to topmost safe same-name process-tree root so parent+child
                    // audio sessions of the same app aren't double-captured.
                    uint root = pid;
                    var guard = new HashSet<uint>();
                    while (guard.Add(root)) {
                        uint ppid;
                        if (!parents.TryGetValue(root, out ppid) || ppid == 0 || ppid == 4 || !alivePids.Contains(ppid)) break;
                        if (blockedPids.Contains(ppid) || blockedOrAncestor.Contains(ppid)) break;
                        string pName;
                        exeNames.TryGetValue(ppid, out pName);
                        pName = pName ?? "";
                        if (IsShellOrSystemRoot(pName)) break;
                        if (!string.Equals(pName, baseName, StringComparison.OrdinalIgnoreCase)) break;
                        root = ppid;
                    }
                    candidateRoots.Add(root);
                }
            } else {
                // WHITELIST / INCLUDE MODE: capture ONLY matching non-GreenLabs apps.
                if (filterTerms != null && filterTerms.Length > 0) {
                    // Propagate whitelist match down to non-GreenLabs descendants.
                    var matchedPids = new HashSet<uint>();
                    foreach (uint pid in alivePids) {
                        if (greenLabsPids.Contains(pid)) continue;
                        uint cur = pid;
                        var guard = new HashSet<uint>();
                        while (guard.Add(cur)) {
                            if (greenLabsPids.Contains(cur)) break;
                            if (whitelistSeedPids.Contains(cur)) {
                                matchedPids.Add(pid);
                                break;
                            }
                            uint ppid;
                            if (!parents.TryGetValue(cur, out ppid) || ppid == 0 || !alivePids.Contains(ppid)) break;
                            string pName;
                            exeNames.TryGetValue(ppid, out pName);
                            if (IsShellOrSystemRoot(pName ?? "")) break;
                            cur = ppid;
                        }
                    }

                    // 1) Matched audio sessions: climb to topmost safe matched root.
                    foreach (uint pid in sessions.Keys) {
                        if (!matchedPids.Contains(pid)) continue;
                        if (greenLabsPids.Contains(pid) || greenLabsOrAncestor.Contains(pid)) continue;

                        string baseName;
                        exeNames.TryGetValue(pid, out baseName);
                        if (IsShellOrSystemRoot(baseName ?? "")) continue;

                        uint root = pid;
                        var guard = new HashSet<uint>();
                        while (guard.Add(root)) {
                            uint ppid;
                            if (!parents.TryGetValue(root, out ppid) || ppid == 0 || ppid == 4 || !alivePids.Contains(ppid)) break;
                            if (!matchedPids.Contains(ppid)) break;
                            if (greenLabsPids.Contains(ppid) || greenLabsOrAncestor.Contains(ppid)) break;
                            string pName;
                            exeNames.TryGetValue(ppid, out pName);
                            if (IsShellOrSystemRoot(pName ?? "")) break;
                            root = ppid;
                        }
                        candidateRoots.Add(root);
                    }

                    // 2) Top-level matched app roots even before they open an audio session
                    //    (so whitelist mode captures immediately with zero startup delay).
                    foreach (uint pid in matchedPids) {
                        if (greenLabsPids.Contains(pid) || greenLabsOrAncestor.Contains(pid)) continue;
                        string baseName;
                        exeNames.TryGetValue(pid, out baseName);
                        if (IsShellOrSystemRoot(baseName ?? "")) continue;

                        uint ppid;
                        bool hasMatchedParent = parents.TryGetValue(pid, out ppid) && ppid != 0 && matchedPids.Contains(ppid);
                        if (!hasMatchedParent) {
                            candidateRoots.Add(pid);
                        }
                    }
                }
            }

            // Prune any candidate root B that already has an ancestor A in candidateRoots
            // to guarantee zero double-capture across parent+child process trees.
            foreach (uint pid in candidateRoots) {
                bool coveredByAncestor = false;
                uint cur = pid;
                var guard = new HashSet<uint>();
                while (guard.Add(cur)) {
                    uint ppid;
                    if (!parents.TryGetValue(cur, out ppid) || ppid == 0 || !alivePids.Contains(ppid)) break;
                    if (candidateRoots.Contains(ppid)) {
                        coveredByAncestor = true;
                        break;
                    }
                    cur = ppid;
                }
                if (!coveredByAncestor) {
                    string name;
                    exeNames.TryGetValue(pid, out name);
                    result[pid] = string.IsNullOrEmpty(name) ? ("pid-" + pid) : name;
                }
            }

            return result;
        }

        static Dictionary<string, string> ParseQuery(string rawQuery) {
            var map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            if (string.IsNullOrEmpty(rawQuery)) return map;
            string q = rawQuery.StartsWith("?") ? rawQuery.Substring(1) : rawQuery;
            foreach (var pair in q.Split(new[] { '&' }, StringSplitOptions.RemoveEmptyEntries)) {
                int eq = pair.IndexOf('=');
                if (eq < 0) continue;
                string k = Uri.UnescapeDataString(pair.Substring(0, eq).Replace('+', ' '));
                string v = Uri.UnescapeDataString(pair.Substring(eq + 1).Replace('+', ' '));
                map[k] = v;
            }
            return map;
        }

        [MTAThread]
        static int Main(string[] args) {
            _currentPid = Process.GetCurrentProcess().Id;
            DetectLauncherGreenLabsPid();

            int port = 25641;
            string modeArg = null;
            string excludeArg = null;
            string includeArg = null;

            foreach (var a in args) {
                if (a.StartsWith("--port=")) int.TryParse(a.Substring(7), out port);
                else if (a.StartsWith("--mode=")) modeArg = a.Substring(7).Trim().ToLowerInvariant();
                else if (a.StartsWith("--exclude=")) excludeArg = a.Substring(10);
                else if (a.StartsWith("--include=")) includeArg = a.Substring(10);
            }

            if (includeArg != null || modeArg == "whitelist" || modeArg == "include") {
                _defaultWhitelist = true;
                _defaultTerms = ParseAppList(includeArg ?? "");
            } else {
                _defaultWhitelist = false;
                _defaultTerms = excludeArg != null ? ParseAppList(excludeArg) : new string[] { "discord" };
            }

            // Start() lanca quando a porta ja esta tomada - tipicamente por uma
            // instancia anterior que nao morreu junto com o app. Tenta algumas vezes
            // dando tempo do http.sys liberar o registro.
            HttpListener listener = null;
            bool ouvindo = false;
            for (int tentativa = 1; tentativa <= 5 && !ouvindo; tentativa++) {
                try {
                    listener = new HttpListener();
                    listener.Prefixes.Add("http://127.0.0.1:" + port + "/audio/");
                    listener.Start();
                    ouvindo = true;
                } catch (HttpListenerException ex) {
                    Log("[start] porta " + port + " ocupada (tentativa " + tentativa + "/5): " + ex.Message);
                    try { if (listener != null) listener.Close(); } catch { }
                    if (tentativa == 5) {
                        Log("[start] desistindo: outra instancia do capturador ainda segura a porta.");
                        return 1;
                    }
                    Thread.Sleep(400 * tentativa);
                } catch (Exception ex) {
                    Log("[start] falha inesperada: " + ex.Message);
                    return 1;
                }
            }

            Log("Audio capture listening on " + port + " (mode: "
                + (_defaultWhitelist ? "whitelist/include" : "blacklist/exclude")
                + ", apps: [" + string.Join(", ", _defaultTerms) + "], GreenLabs unconditionally blocked)");

            timeBeginPeriod(1);
            try {
                while (_running) {
                    try {
                        var ctx = listener.GetContext();
                        var t = new Thread((ThreadStart)delegate { HandleStream(ctx); });
                        t.IsBackground = true;
                        t.SetApartmentState(ApartmentState.MTA);
                        t.Start();
                    } catch {
                        if (!_running) break;
                    }
                }
            } finally {
                timeEndPeriod(1);
                try { if (listener != null) listener.Close(); } catch { }
            }
            return 0;
        }

        static void HandleStream(HttpListenerContext ctx) {
            // Handle CORS preflight cleanly if requested.
            if (string.Equals(ctx.Request.HttpMethod, "OPTIONS", StringComparison.OrdinalIgnoreCase)) {
                try {
                    ctx.Response.Headers.Add("Access-Control-Allow-Origin", "*");
                    ctx.Response.Headers.Add("Access-Control-Allow-Methods", "GET, OPTIONS");
                    ctx.Response.Headers.Add("Access-Control-Allow-Headers", "*");
                    ctx.Response.StatusCode = 204;
                    ctx.Response.Close();
                } catch { }
                return;
            }

            // Allow per-request override via query params (?mode=whitelist&apps=... or ?include=... / ?exclude=...),
            // falling back to CLI defaults. GreenLabs is ALWAYS unconditionally blocked.
            var query = ParseQuery(ctx.Request.Url != null ? ctx.Request.Url.Query : "");
            bool isWhitelist = _defaultWhitelist;
            string[] filterTerms = _defaultTerms;

            string qMode;
            string qApps;
            string qInclude;
            string qExclude;
            if (query.TryGetValue("include", out qInclude)) {
                isWhitelist = true;
                filterTerms = ParseAppList(qInclude);
            } else if (query.TryGetValue("exclude", out qExclude)) {
                isWhitelist = false;
                filterTerms = ParseAppList(qExclude);
            } else if (query.TryGetValue("mode", out qMode)) {
                string m = qMode.Trim().ToLowerInvariant();
                isWhitelist = (m == "whitelist" || m == "include");
                if (query.TryGetValue("apps", out qApps)) {
                    filterTerms = ParseAppList(qApps);
                } else if (isWhitelist) {
                    filterTerms = new string[0];
                }
            } else if (query.TryGetValue("apps", out qApps)) {
                filterTerms = ParseAppList(qApps);
            }

            var mixLock = new object();
            var activeMap = new Dictionary<uint, ProcessLoopbackCapture>();
            var activeList = new List<ProcessLoopbackCapture>();
            var failedCooldown = new Dictionary<uint, long>();
            var stopEvent = new ManualResetEvent(false);
            int streamRunning = 1;

            Thread scanner = null;
            try {
                Log("[stream] new connection (mode=" + (isWhitelist ? "whitelist" : "blacklist")
                    + ", apps=[" + string.Join(", ", filterTerms) + "])");

                // Background session scanner: enumerates audio sessions every ~500ms,
                // opens INCLUDE captures for allowed roots, and disposes ended/blocked ones
                // without ever blocking the 10ms audio mixing loop.
                scanner = new Thread((ThreadStart)delegate {
                    while (_running && Thread.VolatileRead(ref streamRunning) != 0) {
                        try {
                            var targets = ResolveTargetRootPids(isWhitelist, filterTerms);
                            long nowMs = Environment.TickCount & 0x7FFFFFFF;

                            List<KeyValuePair<uint, string>> toAdd = new List<KeyValuePair<uint, string>>();
                            List<uint> toRemovePids = new List<uint>();

                            lock (mixLock) {
                                foreach (var kv in activeMap) {
                                    if (!targets.ContainsKey(kv.Key) || kv.Value.Faulted) {
                                        toRemovePids.Add(kv.Key);
                                    }
                                }
                                foreach (var kv in targets) {
                                    if (activeMap.ContainsKey(kv.Key)) continue;
                                    long retryAfter;
                                    if (failedCooldown.TryGetValue(kv.Key, out retryAfter)) {
                                        long diff = (retryAfter - nowMs) & 0x7FFFFFFF;
                                        if (diff > 0 && diff < 60000) continue;
                                    }
                                    toAdd.Add(kv);
                                }
                            }

                            // Activate new WASAPI INCLUDE streams outside mixLock.
                            var newlyOpened = new List<ProcessLoopbackCapture>();
                            foreach (var kv in toAdd) {
                                if (Thread.VolatileRead(ref streamRunning) == 0 || !_running) break;
                                try {
                                    var cap = new ProcessLoopbackCapture(kv.Key, kv.Value);
                                    newlyOpened.Add(cap);
                                    Log("[mixer] + capturing pid " + kv.Key + " (" + kv.Value + ")");
                                } catch (Exception ex) {
                                    Log("[mixer] ! failed pid " + kv.Key + " (" + kv.Value + "): " + ex.Message);
                                    failedCooldown[kv.Key] = (nowMs + 5000) & 0x7FFFFFFF;
                                }
                            }

                            // Swap active set briefly under mixLock.
                            var toDispose = new List<ProcessLoopbackCapture>();
                            lock (mixLock) {
                                foreach (uint pid in toRemovePids) {
                                    ProcessLoopbackCapture oldCap;
                                    if (activeMap.TryGetValue(pid, out oldCap)) {
                                        activeMap.Remove(pid);
                                        activeList.Remove(oldCap);
                                        toDispose.Add(oldCap);
                                        Log("[mixer] - removed pid " + pid + " (" + oldCap.ProcessName + ")");
                                    }
                                }
                                foreach (var cap in newlyOpened) {
                                    if (Thread.VolatileRead(ref streamRunning) == 0 || activeMap.ContainsKey(cap.RootPid)) {
                                        toDispose.Add(cap);
                                    } else {
                                        activeMap[cap.RootPid] = cap;
                                        activeList.Add(cap);
                                        failedCooldown.Remove(cap.RootPid);
                                    }
                                }
                            }

                            foreach (var cap in toDispose) {
                                try { cap.Dispose(); } catch { }
                            }
                        } catch (Exception ex) {
                            Log("[scanner] " + ex.Message);
                        }

                        if (stopEvent.WaitOne(500)) break;
                    }
                });
                scanner.IsBackground = true;
                scanner.SetApartmentState(ApartmentState.MTA);
                scanner.Start();

                ctx.Response.Headers.Add("Access-Control-Allow-Origin", "*");
                ctx.Response.Headers.Add("Access-Control-Expose-Headers", "X-Sample-Rate, X-Channels, X-Bits");
                ctx.Response.Headers.Add("X-Sample-Rate", ProcessLoopbackCapture.SampleRate.ToString());
                ctx.Response.Headers.Add("X-Channels", ProcessLoopbackCapture.Channels.ToString());
                ctx.Response.Headers.Add("X-Bits", "32");
                ctx.Response.ContentType = "application/octet-stream";
                ctx.Response.SendChunked = true;

                int tickSamples = ProcessLoopbackCapture.TickSamples; // 480 frames * 2 channels = 960 floats
                var mix = new float[tickSamples];
                var outBytes = new byte[tickSamples * 4];

                var sw = Stopwatch.StartNew();
                double nextTickMs = 0.0;

                using (var output = ctx.Response.OutputStream) {
                    while (_running && Thread.VolatileRead(ref streamRunning) != 0 && output.CanWrite) {
                        Array.Clear(mix, 0, tickSamples);

                        lock (mixLock) {
                            for (int i = 0; i < activeList.Count; i++) {
                                activeList[i].DrainAndMixInto(mix, tickSamples);
                            }
                        }

                        for (int i = 0; i < tickSamples; i++) {
                            float v = mix[i];
                            if (v > 1.0f) v = 1.0f;
                            else if (v < -1.0f) v = -1.0f;
                            mix[i] = v;
                        }

                        Buffer.BlockCopy(mix, 0, outBytes, 0, outBytes.Length);
                        output.Write(outBytes, 0, outBytes.Length);
                        output.Flush();

                        nextTickMs += 10.0;
                        double remain = nextTickMs - sw.Elapsed.TotalMilliseconds;
                        if (remain > 1.5) {
                            Thread.Sleep((int)(remain - 0.5));
                        } else if (remain < -100.0) {
                            nextTickMs = sw.Elapsed.TotalMilliseconds;
                        }
                    }
                }
            } catch (Exception ex) {
                Log("[stream] ended: " + ex.Message);
            } finally {
                Interlocked.Exchange(ref streamRunning, 0);
                try { stopEvent.Set(); } catch { }
                if (scanner != null) {
                    try { scanner.Join(1500); } catch { }
                }
                List<ProcessLoopbackCapture> remaining;
                lock (mixLock) {
                    remaining = new List<ProcessLoopbackCapture>(activeList);
                    activeList.Clear();
                    activeMap.Clear();
                }
                foreach (var cap in remaining) {
                    try { cap.Dispose(); } catch { }
                }
                try { stopEvent.Close(); } catch { }
            }
        }
    }
}
