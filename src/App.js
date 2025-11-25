import React, { useState, useEffect } from 'react';
import { 
  Activity, AlertCircle, Calculator, Pill, Scale, User, FileText, ChevronRight, 
  Loader2, Info, Key, Cpu, Database, CheckCircle, Settings, Server, 
  LayoutDashboard, MessageSquare, QrCode, Users, LogOut, Send, ClipboardList,
  Share2, ShieldAlert, History
} from 'lucide-react';

// ==========================================
// 真实二维码组件 (使用国内高速源)
// ==========================================
const RealQRCode = ({ targetUrl }) => {
  const [qrSrc, setQrSrc] = useState('');

  useEffect(() => {
    if (targetUrl) {
      // 使用 uomg API 生成二维码，国内访问速度快
      const apiUrl = `https://api.uomg.com/api/qr?url=${encodeURIComponent(targetUrl)}`;
      setQrSrc(apiUrl);
    }
  }, [targetUrl]);

  return (
    <div className="bg-white p-3 rounded-xl border-2 border-slate-900 inline-block shadow-md">
      {qrSrc ? (
        <img src={qrSrc} alt="Scan Code" className="w-48 h-48 object-contain" />
      ) : (
        <div className="w-48 h-48 bg-slate-100 flex items-center justify-center text-slate-400">
          <Loader2 className="animate-spin" />
        </div>
      )}
      <p className="text-center text-xs font-mono mt-2 text-slate-500 font-bold tracking-wider">SCAN TO ACCESS</p>
    </div>
  );
};

// ==========================================
// 1. 用户端组件 (User Interface)
// ==========================================
const UserView = ({ globalConfig, onLogData, onSendFeedback, onLogout }) => {
  const [formData, setFormData] = useState({
    age: '', gender: 'male', height: '', weight: '', symptoms: '', allergies: '', history: ''
  });
  const [bmi, setBmi] = useState(null);
  const [status, setStatus] = useState('idle');
  const [calibrationLog, setCalibrationLog] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [feedbackText, setFeedbackText] = useState('');
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);

  const inputClass = "w-full p-3 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-blue-500 transition-all text-sm";

  // 自动计算 BMI
  useEffect(() => {
    if (formData.height && formData.weight) {
      const h = parseFloat(formData.height) / 100;
      const w = parseFloat(formData.weight);
      if (h > 0 && w > 0) setBmi((w / (h * h)).toFixed(1));
    } else {
      setBmi(null);
    }
  }, [formData.height, formData.weight]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const getBMIStatus = (value) => {
    if (!value) return { text: '-', color: 'text-gray-400', bg: 'bg-gray-100' };
    if (value < 18.5) return { text: '偏瘦', color: 'text-blue-600', bg: 'bg-blue-100' };
    if (value < 24) return { text: '正常', color: 'text-green-600', bg: 'bg-green-100' };
    if (value < 28) return { text: '超重', color: 'text-orange-600', bg: 'bg-orange-100' };
    return { text: '肥胖', color: 'text-red-600', bg: 'bg-red-100' };
  };

  const handleFeedbackSubmit = () => {
    if(!feedbackText.trim()) return;
    onSendFeedback({
      user: `用户 (BMI: ${bmi || 'N/A'})`,
      content: feedbackText,
      time: new Date().toLocaleString()
    });
    setFeedbackText('');
    setShowFeedbackModal(false);
    alert("反馈已提交，感谢您的建议！");
  };

  const simulateCalibration = async () => {
    setStatus('calibrating');
    setCalibrationLog([]);
    const logs = [
      `正在连接计算节点...`,
      `目标模型: ${globalConfig.modelId || "deepseek-chat (Default)"}`,
      `检测到体重 ${formData.weight}kg，加载代谢参数...`,
      "微调模型权重激活...",
      "准备生成方案..."
    ];
    for (const log of logs) {
      setCalibrationLog(prev => [...prev, log]);
      await new Promise(r => setTimeout(r, 500));
    }
  };

  const analyzeHealth = async () => {
    if (!formData.symptoms || !formData.weight) {
      setError("请至少填写体重和当前症状描述。");
      return;
    }
    if (!globalConfig.apiKey) {
      setError("系统未配置 API Key，请联系管理员。");
      return;
    }
    
    setError(null);
    setResult(null);
    await simulateCalibration();
    setStatus('analyzing');

    const systemPrompt = `你是一个基于用户生理参数微调过的AI药剂师。请严格按照 JSON 格式输出。
    用户体重为 ${formData.weight}kg，这是核心依据。
    请根据用户的过敏史(${formData.allergies || '无'})和既往病史(${formData.history || '无'})进行严格的禁忌筛查。
    返回结构：{ "core_dosage": "核心剂量", "dosage_adjustment_reason": "调整理由", "medicines_table": [{"name":"", "reason":"", "quantity":""}], "analysis": "分析", "warnings": "警告" }`;

    const userPrompt = `用户档案：性别${formData.gender}，年龄${formData.age}，身高${formData.height}，体重${formData.weight}，症状${formData.symptoms}，过敏史${formData.allergies}，既往病史${formData.history}`;

    try {
      const response = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${globalConfig.apiKey}`
        },
        body: JSON.stringify({
          model: globalConfig.modelId || "deepseek-chat",
          messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }],
          stream: false,
          temperature: 0.7,
          response_format: { type: "json_object" }
        })
      });

      if (!response.ok) throw new Error('云端计算服务响应失败');
      
      const data = await response.json();
      let content = data.choices?.[0]?.message?.content.replace(/```json/g, '').replace(/```/g, '');
      const parsedResult = JSON.parse(content);
      
      setResult(parsedResult);
      setStatus('success');
      
      onLogData({
        time: new Date().toLocaleString(),
        weight: formData.weight,
        symptoms: formData.symptoms.substring(0, 20) + '...',
        diagnosis: parsedResult.analysis.substring(0, 20) + '...'
      });

    } catch (err) {
      setError(err.message || "分析失败，请重试");
      setStatus('error');
    }
  };

  const bmiStatus = getBMIStatus(bmi);

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 pb-20">
      <header className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white p-4 shadow-lg flex justify-between items-center sticky top-0 z-20">
        <div className="flex items-center gap-2">
          <Activity size={20} />
          <h1 className="font-bold text-lg">AI 智能药箱</h1>
        </div>
        <button onClick={onLogout} className="text-white/80 hover:text-white text-xs bg-white/10 px-3 py-1 rounded-full">
          退出 / Exit
        </button>
      </header>

      <main className="p-4 max-w-lg mx-auto space-y-4">
        <div className="bg-white rounded-xl shadow-sm p-5 space-y-4">
          <div className="flex items-center gap-2 text-slate-700 border-b border-slate-100 pb-2">
             <User size={18} className="text-blue-600" />
             <span className="font-bold">身体档案</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
             <input type="number" name="age" placeholder="年龄" onChange={handleInputChange} className={inputClass} />
             <select name="gender" onChange={handleInputChange} className={inputClass}><option value="male">男</option><option value="female">女</option></select>
             <input type="number" name="height" placeholder="身高(cm)" onChange={handleInputChange} className={inputClass} />
             <input type="number" name="weight" placeholder="体重(kg)" onChange={handleInputChange} className={`${inputClass} font-bold`} />
          </div>
          <div className={`p-3 rounded-lg flex justify-between border ${bmiStatus.bg}`}>
             <span className="text-sm text-slate-600">BMI: {bmi || '--'}</span>
             <span className={`text-xs font-bold px-2 py-0.5 rounded bg-white ${bmiStatus.color}`}>{bmiStatus.text}</span>
          </div>
          <textarea name="symptoms" rows="2" placeholder="描述症状 (必填)..." onChange={handleInputChange} className={`${inputClass} resize-none`}></textarea>
          
          {/* 修改点：独立分开的输入框 */}
          <div className="space-y-3 pt-2">
            <div className="relative">
              <input type="text" name="allergies" placeholder="过敏史 (如：青霉素、磺胺...)" onChange={handleInputChange} className={`${inputClass} pl-9 border-orange-200 focus:border-orange-500`} />
              <ShieldAlert size={16} className="absolute left-3 top-3.5 text-orange-400" />
            </div>
            <div className="relative">
              <input type="text" name="history" placeholder="既往病史 (如：高血压、糖尿病...)" onChange={handleInputChange} className={`${inputClass} pl-9`} />
              <History size={16} className="absolute left-3 top-3.5 text-slate-400" />
            </div>
          </div>
          
          <button onClick={analyzeHealth} disabled={status === 'calibrating' || status === 'analyzing'} className="w-full py-3 bg-blue-600 text-white rounded-lg font-bold shadow-md active:scale-95 transition-transform flex justify-center gap-2 mt-2">
             {status === 'idle' || status === 'success' || status === 'error' ? <>开始分析 <ChevronRight/></> : <><Loader2 className="animate-spin"/> 计算中</>}
          </button>
          {error && <p className="text-red-500 text-sm text-center">{error}</p>}
        </div>

        {(status === 'calibrating' || status === 'analyzing') && (
           <div className="bg-black text-green-400 p-4 rounded-xl font-mono text-xs space-y-1 shadow-xl">
              {calibrationLog.map((l, i) => <div key={i}>&gt; {l}</div>)}
              {status === 'analyzing' && <div className="animate-pulse">&gt; ANALYZING_DATA_STREAM...</div>}
           </div>
        )}

        {status === 'success' && result && (
           <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4">
              <div className="bg-gradient-to-br from-indigo-600 to-blue-600 p-5 rounded-xl text-white shadow-lg relative overflow-hidden">
                 <Pill className="absolute right-[-10px] top-[-10px] opacity-10 w-32 h-32" />
                 <div className="text-sm opacity-80 mb-1">核心推荐</div>
                 <div className="text-2xl font-bold mb-2">{result.core_dosage}</div>
                 <div className="text-xs bg-white/20 p-2 rounded border border-white/10">{result.dosage_adjustment_reason}</div>
              </div>

              <div className="bg-white p-4 rounded-xl shadow-sm space-y-3">
                 <h3 className="font-bold text-slate-700 flex items-center gap-2"><FileText size={16}/> 药品清单</h3>
                 {result.medicines_table?.map((m, i) => (
                    <div key={i} className="flex justify-between items-center text-sm border-b border-slate-50 last:border-0 pb-2 mb-2 last:pb-0 last:mb-0">
                       <span className="font-bold">{m.name}</span>
                       <span className="text-blue-600 bg-blue-50 px-2 py-0.5 rounded">{m.quantity}</span>
                    </div>
                 ))}
              </div>
              
              <div className="bg-red-50 p-4 rounded-xl text-sm text-red-700 border border-red-100">
                 <strong>警告：</strong> {result.warnings}
              </div>
           </div>
        )}
      </main>
      
      <div className="fixed bottom-6 right-6">
        <button onClick={() => setShowFeedbackModal(true)} className="bg-white p-3 rounded-full shadow-lg shadow-blue-900/20 text-blue-600 border border-blue-100 hover:scale-110 transition-transform">
           <MessageSquare size={24} />
        </button>
      </div>

      {showFeedbackModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end md:items-center justify-center p-4">
           <div className="bg-white w-full max-w-md rounded-xl p-5 space-y-4 animate-in slide-in-from-bottom-10">
              <h3 className="font-bold text-lg">意见反馈</h3>
              <textarea 
                className="w-full border p-3 rounded-lg h-32 resize-none" 
                placeholder="请告诉我们您的使用体验或建议..."
                value={feedbackText}
                onChange={e => setFeedbackText(e.target.value)}
              ></textarea>
              <div className="flex gap-3">
                 <button onClick={() => setShowFeedbackModal(false)} className="flex-1 py-2 text-slate-500 bg-slate-100 rounded-lg">取消</button>
                 <button onClick={handleFeedbackSubmit} className="flex-1 py-2 bg-blue-600 text-white rounded-lg">发送</button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

// ==========================================
// 2. 后台管理组件 (Admin Dashboard)
// ==========================================
const AdminView = ({ globalConfig, setGlobalConfig, logs, feedbacks, onLogout }) => {
  const [activeTab, setActiveTab] = useState('config');
  const [tempKey, setTempKey] = useState(globalConfig.apiKey);
  const [tempModel, setTempModel] = useState(globalConfig.modelId);
  const [serverUrl, setServerUrl] = useState('');
  
  // 默认获取当前 URL
  useEffect(() => {
    const current = window.location.href.split('?')[0];
    setServerUrl(current);
  }, []);

  const saveConfig = () => {
    setGlobalConfig({ apiKey: tempKey, modelId: tempModel });
    alert("API 配置已保存。");
  };

  const finalUserUrl = `${serverUrl}?view=user`;

  return (
    <div className="min-h-screen bg-slate-100 flex font-sans text-slate-800">
      <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col hidden md:flex">
        <div className="p-6 border-b border-slate-800">
           <h1 className="text-white font-bold text-xl flex items-center gap-2"><LayoutDashboard/> Admin OS</h1>
           <p className="text-xs text-slate-500 mt-1">医疗模型控制台 v2.5</p>
        </div>
        <nav className="flex-1 p-4 space-y-2">
           <button onClick={() => setActiveTab('config')} className={`w-full text-left p-3 rounded-lg flex items-center gap-3 ${activeTab === 'config' ? 'bg-blue-600 text-white' : 'hover:bg-slate-800'}`}>
              <Settings size={18}/> 配置与二维码
           </button>
           <button onClick={() => setActiveTab('stats')} className={`w-full text-left p-3 rounded-lg flex items-center gap-3 ${activeTab === 'stats' ? 'bg-blue-600 text-white' : 'hover:bg-slate-800'}`}>
              <Users size={18}/> 用户数据监控
           </button>
           <button onClick={() => setActiveTab('feedbacks')} className={`w-full text-left p-3 rounded-lg flex items-center gap-3 ${activeTab === 'feedbacks' ? 'bg-blue-600 text-white' : 'hover:bg-slate-800'}`}>
              <MessageSquare size={18}/> 意见反馈箱
              {feedbacks.length > 0 && <span className="ml-auto bg-red-500 text-white text-[10px] px-1.5 py-0.5 rounded-full">{feedbacks.length}</span>}
           </button>
        </nav>
        <div className="p-4 border-t border-slate-800">
           <button onClick={onLogout} className="flex items-center gap-2 text-sm hover:text-white"><LogOut size={16}/> 退出登录</button>
        </div>
      </aside>

      <main className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-4xl mx-auto">
           <div className="md:hidden mb-6 flex justify-between items-center">
              <h1 className="font-bold text-xl">后台管理</h1>
              <button onClick={onLogout} className="text-sm bg-slate-200 px-3 py-1 rounded">退出</button>
           </div>

           {activeTab === 'config' && (
             <div className="space-y-6 animate-in fade-in">
                {/* 1. API 配置 */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                   <h2 className="text-lg font-bold mb-4 flex items-center gap-2"><Server size={20}/> API 核心配置</h2>
                   <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium mb-1">DeepSeek API Key</label>
                        <input type="password" value={tempKey} onChange={e => setTempKey(e.target.value)} className="w-full p-3 border rounded-lg font-mono text-sm bg-slate-50" placeholder="sk-..." />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-1">微调模型 ID (Model ID)</label>
                        <input type="text" value={tempModel} onChange={e => setTempModel(e.target.value)} className="w-full p-3 border rounded-lg font-mono text-sm bg-slate-50" placeholder="deepseek-chat" />
                      </div>
                      <button onClick={saveConfig} className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">保存生效</button>
                   </div>
                </div>

                {/* 2. 二维码生成 (简化版) */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                   <div className="flex flex-col md:flex-row gap-8">
                      <div className="flex-1 space-y-4">
                        <h2 className="text-lg font-bold flex items-center gap-2"><QrCode size={20}/> 二维码生成器</h2>
                        
                        <div>
                           <label className="block text-sm font-medium mb-1 flex items-center gap-2">
                             <Share2 size={14} /> 网站访问地址 (URL)
                           </label>
                           <input 
                             type="text" 
                             value={serverUrl} 
                             onChange={(e) => setServerUrl(e.target.value)}
                             className="w-full p-3 border rounded-lg font-mono text-sm bg-indigo-50 text-indigo-900 border-indigo-200" 
                             placeholder="输入您网站的网址，例如 https://myapp.vercel.app"
                           />
                           <p className="text-xs text-slate-400 mt-1">
                             生成的二维码将指向: <span className="font-mono text-slate-600 font-bold">{finalUserUrl}</span>
                           </p>
                        </div>
                      </div>
                      
                      {/* 右侧二维码 */}
                      <div className="flex flex-col items-center justify-center pt-4 md:pt-0">
                         <RealQRCode targetUrl={finalUserUrl} />
                         <button onClick={() => window.print()} className="mt-4 text-blue-600 text-sm font-medium hover:underline">打印二维码</button>
                      </div>
                   </div>
                </div>
             </div>
           )}

           {activeTab === 'stats' && (
             <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden animate-in fade-in">
                <div className="p-4 border-b border-slate-100 flex justify-between items-center">
                   <h2 className="font-bold">用户使用日志</h2>
                   <span className="text-xs bg-slate-100 px-2 py-1 rounded text-slate-500">共 {logs.length} 条记录</span>
                </div>
                <div className="overflow-x-auto">
                   <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 text-slate-500">
                         <tr>
                            <th className="p-4">时间</th>
                            <th className="p-4">体重</th>
                            <th className="p-4">症状摘要</th>
                            <th className="p-4">AI 诊断摘要</th>
                         </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                         {logs.length === 0 ? (
                           <tr><td colSpan="4" className="p-8 text-center text-slate-400">暂无数据</td></tr>
                         ) : (
                           logs.map((log, i) => (
                             <tr key={i} className="hover:bg-slate-50">
                                <td className="p-4 text-slate-500">{log.time}</td>
                                <td className="p-4 font-bold">{log.weight} kg</td>
                                <td className="p-4 text-slate-700">{log.symptoms}</td>
                                <td className="p-4 text-blue-600">{log.diagnosis}</td>
                             </tr>
                           ))
                         )}
                      </tbody>
                   </table>
                </div>
             </div>
           )}

           {activeTab === 'feedbacks' && (
              <div className="grid gap-4 animate-in fade-in">
                 {feedbacks.length === 0 ? (
                    <div className="text-center p-12 text-slate-400 bg-white rounded-xl">暂无用户反馈</div>
                 ) : (
                    feedbacks.map((fb, i) => (
                       <div key={i} className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
                          <div className="flex justify-between items-start mb-2">
                             <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-xs">U</div>
                                <span className="font-bold text-slate-700">{fb.user}</span>
                             </div>
                             <span className="text-xs text-slate-400">{fb.time}</span>
                          </div>
                          <p className="text-slate-600 bg-slate-50 p-3 rounded-lg text-sm">{fb.content}</p>
                       </div>
                    ))
                 )}
              </div>
           )}
        </div>
      </main>
    </div>
  );
};

// ==========================================
// 3. 入口与路由控制 (Main Router)
// ==========================================
const App = () => {
  const [view, setView] = useState('landing');
  const [globalConfig, setGlobalConfig] = useState({ apiKey: '', modelId: '' });
  const [logs, setLogs] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'user') {
      setView('user');
    }
  }, []);

  const handleLogData = (log) => setLogs(prev => [log, ...prev]);
  const handleFeedback = (fb) => setFeedbacks(prev => [fb, ...prev]);

  if (view === 'admin') {
    return <AdminView 
      globalConfig={globalConfig} 
      setGlobalConfig={setGlobalConfig} 
      logs={logs}
      feedbacks={feedbacks}
      onLogout={() => setView('landing')} 
    />;
  }

  if (view === 'user') {
    return <UserView 
      globalConfig={globalConfig} 
      onLogData={handleLogData}
      onSendFeedback={handleFeedback}
      onLogout={() => setView('landing')} 
    />;
  }

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-6 font-sans">
      <div className="max-w-md w-full space-y-8 text-center">
         <div className="space-y-2">
            <div className="w-16 h-16 bg-blue-600 rounded-2xl mx-auto flex items-center justify-center shadow-lg shadow-blue-500/50 mb-6">
               <Activity className="text-white w-8 h-8" />
            </div>
            <h1 className="text-3xl font-bold text-white tracking-tight">智能医疗系统</h1>
            <p className="text-slate-400">Smart Medical Assistant System</p>
         </div>

         <div className="grid grid-cols-2 gap-4">
            <button 
              onClick={() => setView('admin')}
              className="bg-slate-800 hover:bg-slate-700 text-white p-6 rounded-2xl border border-slate-700 transition-all group"
            >
               <Settings className="mx-auto mb-3 text-slate-400 group-hover:text-blue-400" />
               <div className="font-bold">后台管理</div>
               <div className="text-xs text-slate-500 mt-1">Admin Dashboard</div>
            </button>

            <button 
              onClick={() => setView('user')}
              className="bg-white hover:bg-slate-50 text-slate-900 p-6 rounded-2xl shadow-xl transition-all group"
            >
               <User className="mx-auto mb-3 text-blue-600" />
               <div className="font-bold">用户入口</div>
               <div className="text-xs text-slate-500 mt-1">模拟扫描二维码</div>
            </button>
         </div>
         
         <p className="text-xs text-slate-600 pt-8">
            System Status: <span className="text-green-500">Online</span> • Ver 2.5.0
         </p>
      </div>
    </div>
  );
};

export default App;