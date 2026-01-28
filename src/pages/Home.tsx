import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import {
  Send,
  Loader2,
  Copy,
  Download,
  RefreshCw,
  CheckCircle,
  ShoppingCart,
  CreditCard,
  Search,
  BarChart2,
  Code,
  Eye
} from 'lucide-react'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'

// ============================================================================
// TypeScript Interfaces (from actual_test_response)
// ============================================================================

interface ContactInfo {
  email: string | null
  phone: string | null
}

interface DesignPreferences {
  color_scheme: string | null
  layout: string | null
}

interface CollectedData {
  business_name: string | null
  business_description: string | null
  products: any[]
  payment_methods: any[]
  seo_keywords: any[]
  contact_info: ContactInfo
  design_preferences: DesignPreferences
}

interface AgentResult {
  conversation_stage: string
  collected_data: CollectedData
  generated_website: string | null
  next_question: string
  assistant_message: string
}

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}

// ============================================================================
// Constants
// ============================================================================

const AGENT_ID = "6979f59388953e3309db2fbf"

const PROGRESS_STAGES = [
  { key: 'business', label: 'Business Info', icon: ShoppingCart },
  { key: 'products', label: 'Products', icon: ShoppingCart },
  { key: 'payment', label: 'Payment', icon: CreditCard },
  { key: 'seo', label: 'SEO', icon: Search },
  { key: 'generate', label: 'Generate', icon: Code }
]

// ============================================================================
// Helper Functions
// ============================================================================

function getProgressPercentage(stage: string, collectedData: CollectedData): number {
  if (stage === 'complete') return 100

  let completed = 0
  const total = 5

  if (collectedData.business_name) completed++
  if (collectedData.products && collectedData.products.length > 0) completed++
  if (collectedData.payment_methods && collectedData.payment_methods.length > 0) completed++
  if (collectedData.seo_keywords && collectedData.seo_keywords.length > 0) completed++
  if (stage === 'generating' || stage === 'complete') completed++

  return (completed / total) * 100
}

function getCurrentStageIndex(stage: string, collectedData: CollectedData): number {
  if (stage === 'complete') return 4
  if (stage === 'generating') return 4

  if (collectedData.seo_keywords && collectedData.seo_keywords.length > 0) return 3
  if (collectedData.payment_methods && collectedData.payment_methods.length > 0) return 2
  if (collectedData.products && collectedData.products.length > 0) return 1

  return 0
}

function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text).catch((err) => {
    console.error('Failed to copy:', err)
  })
}

function extractHTMLSections(html: string | null) {
  if (!html) return null

  const sections: { [key: string]: string } = {
    full: html,
    payment: '',
    seo: '',
    analytics: ''
  }

  // Extract payment setup section
  const paymentMatch = html.match(/<!--\s*PAYMENT SETUP START\s*-->([\s\S]*?)<!--\s*PAYMENT SETUP END\s*-->/i)
  if (paymentMatch) {
    sections.payment = paymentMatch[1].trim()
  }

  // Extract SEO meta tags
  const headMatch = html.match(/<head>([\s\S]*?)<\/head>/i)
  if (headMatch) {
    const metaTags = headMatch[1].match(/<meta[^>]*>/gi) || []
    sections.seo = metaTags.join('\n')
  }

  // Extract analytics code
  const analyticsMatch = html.match(/<!--\s*ANALYTICS START\s*-->([\s\S]*?)<!--\s*ANALYTICS END\s*-->/i)
  if (analyticsMatch) {
    sections.analytics = analyticsMatch[1].trim()
  }

  return sections
}

// ============================================================================
// Sub-Components (defined inline)
// ============================================================================

function WelcomeScreen({ onStart }: { onStart: () => void }) {
  return (
    <div className="min-h-screen bg-white flex items-center justify-center p-6">
      <div className="max-w-2xl text-center">
        <div className="mb-6">
          <ShoppingCart className="h-16 w-16 mx-auto text-teal-600 mb-4" />
          <h1 className="text-5xl font-bold text-gray-900 mb-4">
            QuickShop Builder
          </h1>
          <p className="text-xl text-gray-600 mb-2">
            Build Your E-commerce Website in Minutes
          </p>
          <p className="text-gray-500">
            Just answer a few questions and get a complete, ready-to-deploy online store
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {PROGRESS_STAGES.map((stage, idx) => {
            const Icon = stage.icon
            return (
              <div key={idx} className="flex flex-col items-center p-4 bg-gray-50 rounded-lg">
                <Icon className="h-8 w-8 text-teal-600 mb-2" />
                <span className="text-sm font-medium text-gray-700">{stage.label}</span>
              </div>
            )
          })}
        </div>

        <Button
          onClick={onStart}
          size="lg"
          className="bg-teal-600 hover:bg-teal-700 text-white px-8 py-6 text-lg"
        >
          Start Building My Shop
        </Button>

        <p className="text-sm text-gray-500 mt-4">
          No coding required • Free to generate • Download instantly
        </p>
      </div>
    </div>
  )
}

function ProgressTracker({ stage, collectedData }: { stage: string, collectedData: CollectedData }) {
  const currentStageIndex = getCurrentStageIndex(stage, collectedData)
  const progressPercent = getProgressPercentage(stage, collectedData)

  return (
    <div className="p-4 bg-white border-b">
      <div className="mb-3">
        <div className="flex justify-between text-sm mb-1">
          <span className="font-medium text-gray-700">Build Progress</span>
          <span className="text-gray-500">{Math.round(progressPercent)}%</span>
        </div>
        <Progress value={progressPercent} className="h-2" />
      </div>

      <div className="grid grid-cols-5 gap-2">
        {PROGRESS_STAGES.map((stageItem, idx) => {
          const Icon = stageItem.icon
          const isActive = idx <= currentStageIndex
          const isCurrent = idx === currentStageIndex

          return (
            <div
              key={idx}
              className={`flex flex-col items-center p-2 rounded transition-all ${
                isActive ? 'bg-teal-50' : 'bg-gray-50'
              }`}
            >
              <Icon className={`h-5 w-5 mb-1 ${
                isActive ? 'text-teal-600' : 'text-gray-400'
              }`} />
              <span className={`text-xs font-medium ${
                isActive ? 'text-teal-700' : 'text-gray-500'
              }`}>
                {stageItem.label}
              </span>
              {isCurrent && (
                <div className="mt-1 h-1 w-8 bg-teal-600 rounded" />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ChatPanel({
  messages,
  inputValue,
  onInputChange,
  onSend,
  loading
}: {
  messages: ChatMessage[]
  inputValue: string
  onInputChange: (value: string) => void
  onSend: () => void
  loading: boolean
}) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  return (
    <div className="flex flex-col h-full">
      <ScrollArea className="flex-1 p-4" ref={scrollRef}>
        <div className="space-y-4">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[80%] rounded-lg px-4 py-2 ${
                msg.role === 'user'
                  ? 'bg-teal-600 text-white'
                  : 'bg-gray-100 text-gray-900'
              }`}>
                <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                <p className={`text-xs mt-1 ${
                  msg.role === 'user' ? 'text-teal-100' : 'text-gray-500'
                }`}>
                  {msg.timestamp.toLocaleTimeString()}
                </p>
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-gray-100 rounded-lg px-4 py-2">
                <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      <div className="p-4 border-t bg-white">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            onSend()
          }}
          className="flex gap-2"
        >
          <Input
            value={inputValue}
            onChange={(e) => onInputChange(e.target.value)}
            placeholder="Type your response..."
            disabled={loading}
            className="flex-1"
          />
          <Button
            type="submit"
            disabled={loading || !inputValue.trim()}
            className="bg-teal-600 hover:bg-teal-700"
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </div>
  )
}

function OutputPanel({
  generatedWebsite,
  stage
}: {
  generatedWebsite: string | null
  stage: string
}) {
  const [copiedTab, setCopiedTab] = useState<string | null>(null)

  if (!generatedWebsite) {
    return (
      <div className="h-full flex items-center justify-center p-8">
        <div className="text-center max-w-md">
          <Eye className="h-16 w-16 mx-auto text-gray-300 mb-4" />
          <h3 className="text-xl font-semibold text-gray-700 mb-2">
            Your Website Preview Will Appear Here
          </h3>
          <p className="text-gray-500">
            Answer the questions to build your custom e-commerce website.
            Your preview will be generated automatically.
          </p>
        </div>
      </div>
    )
  }

  const sections = extractHTMLSections(generatedWebsite)

  const handleCopy = (content: string, tabName: string) => {
    copyToClipboard(content)
    setCopiedTab(tabName)
    setTimeout(() => setCopiedTab(null), 2000)
  }

  const handleDownloadAll = () => {
    if (!generatedWebsite) return

    const blob = new Blob([generatedWebsite], { type: 'text/html' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'website.html'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  return (
    <div className="h-full flex flex-col">
      <div className="p-4 border-b bg-white flex justify-between items-center">
        <div className="flex items-center gap-2">
          <CheckCircle className="h-5 w-5 text-green-600" />
          <span className="font-semibold text-gray-900">Website Generated!</span>
        </div>
        <Button
          onClick={handleDownloadAll}
          className="bg-teal-600 hover:bg-teal-700"
        >
          <Download className="h-4 w-4 mr-2" />
          Download All
        </Button>
      </div>

      <Tabs defaultValue="preview" className="flex-1 flex flex-col">
        <TabsList className="mx-4 mt-4">
          <TabsTrigger value="preview">Preview</TabsTrigger>
          <TabsTrigger value="html">HTML</TabsTrigger>
          <TabsTrigger value="payment">Payment Setup</TabsTrigger>
          <TabsTrigger value="seo">SEO</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="preview" className="flex-1 m-4 mt-2">
          <Card className="h-full">
            <CardContent className="p-0 h-full">
              <iframe
                srcDoc={generatedWebsite}
                className="w-full h-full border-0 rounded"
                title="Website Preview"
                sandbox="allow-same-origin allow-scripts"
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="html" className="flex-1 m-4 mt-2 overflow-hidden">
          <Card className="h-full flex flex-col">
            <CardHeader className="pb-3">
              <div className="flex justify-between items-center">
                <CardTitle className="text-lg">Complete HTML</CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopy(sections?.full || '', 'html')}
                >
                  {copiedTab === 'html' ? (
                    <CheckCircle className="h-4 w-4 mr-2 text-green-600" />
                  ) : (
                    <Copy className="h-4 w-4 mr-2" />
                  )}
                  {copiedTab === 'html' ? 'Copied!' : 'Copy Code'}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="flex-1 overflow-hidden">
              <ScrollArea className="h-full">
                <pre className="text-xs bg-gray-900 text-gray-100 p-4 rounded overflow-x-auto">
                  <code>{sections?.full || ''}</code>
                </pre>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payment" className="flex-1 m-4 mt-2 overflow-hidden">
          <Card className="h-full flex flex-col">
            <CardHeader className="pb-3">
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="text-lg">Payment Integration</CardTitle>
                  <CardDescription>Setup instructions for Stripe/PayPal</CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopy(sections?.payment || 'No payment setup found in generated code', 'payment')}
                >
                  {copiedTab === 'payment' ? (
                    <CheckCircle className="h-4 w-4 mr-2 text-green-600" />
                  ) : (
                    <Copy className="h-4 w-4 mr-2" />
                  )}
                  {copiedTab === 'payment' ? 'Copied!' : 'Copy Code'}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="flex-1 overflow-hidden">
              <ScrollArea className="h-full">
                <pre className="text-xs bg-gray-900 text-gray-100 p-4 rounded overflow-x-auto">
                  <code>{sections?.payment || 'No payment setup found in generated code'}</code>
                </pre>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="seo" className="flex-1 m-4 mt-2 overflow-hidden">
          <Card className="h-full flex flex-col">
            <CardHeader className="pb-3">
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="text-lg">SEO Meta Tags</CardTitle>
                  <CardDescription>Optimized for search engines</CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopy(sections?.seo || 'No SEO tags found', 'seo')}
                >
                  {copiedTab === 'seo' ? (
                    <CheckCircle className="h-4 w-4 mr-2 text-green-600" />
                  ) : (
                    <Copy className="h-4 w-4 mr-2" />
                  )}
                  {copiedTab === 'seo' ? 'Copied!' : 'Copy Code'}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="flex-1 overflow-hidden">
              <ScrollArea className="h-full">
                <pre className="text-xs bg-gray-900 text-gray-100 p-4 rounded overflow-x-auto">
                  <code>{sections?.seo || 'No SEO tags found'}</code>
                </pre>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="flex-1 m-4 mt-2 overflow-hidden">
          <Card className="h-full flex flex-col">
            <CardHeader className="pb-3">
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="text-lg">Analytics Code</CardTitle>
                  <CardDescription>Google Analytics tracking setup</CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopy(sections?.analytics || 'No analytics code found', 'analytics')}
                >
                  {copiedTab === 'analytics' ? (
                    <CheckCircle className="h-4 w-4 mr-2 text-green-600" />
                  ) : (
                    <Copy className="h-4 w-4 mr-2" />
                  )}
                  {copiedTab === 'analytics' ? 'Copied!' : 'Copy Code'}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="flex-1 overflow-hidden">
              <ScrollArea className="h-full">
                <pre className="text-xs bg-gray-900 text-gray-100 p-4 rounded overflow-x-auto">
                  <code>{sections?.analytics || 'No analytics code found'}</code>
                </pre>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

// ============================================================================
// Main Component
// ============================================================================

export default function Home() {
  const [started, setStarted] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [loading, setLoading] = useState(false)
  const [agentResult, setAgentResult] = useState<AgentResult | null>(null)
  const [sessionId, setSessionId] = useState<string>('')

  const handleStart = async () => {
    setStarted(true)
    setLoading(true)

    const newSessionId = `session-${Date.now()}`
    setSessionId(newSessionId)

    try {
      const result = await callAIAgent(
        "I want to build an e-commerce website",
        AGENT_ID,
        { session_id: newSessionId }
      )

      if (result.success && result.response.status === 'success') {
        const data = result.response.result as AgentResult
        setAgentResult(data)

        if (data.assistant_message) {
          setMessages([{
            role: 'assistant',
            content: data.assistant_message,
            timestamp: new Date()
          }])
        }
      }
    } catch (error) {
      console.error('Error starting conversation:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSend = async () => {
    if (!inputValue.trim() || loading) return

    const userMessage = inputValue.trim()
    setInputValue('')

    setMessages(prev => [...prev, {
      role: 'user',
      content: userMessage,
      timestamp: new Date()
    }])

    setLoading(true)

    try {
      const result = await callAIAgent(
        userMessage,
        AGENT_ID,
        { session_id: sessionId }
      )

      if (result.success && result.response.status === 'success') {
        const data = result.response.result as AgentResult
        setAgentResult(data)

        if (data.assistant_message) {
          setMessages(prev => [...prev, {
            role: 'assistant',
            content: data.assistant_message,
            timestamp: new Date()
          }])
        }
      } else {
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: 'Sorry, I encountered an error. Please try again.',
          timestamp: new Date()
        }])
      }
    } catch (error) {
      console.error('Error sending message:', error)
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.',
        timestamp: new Date()
      }])
    } finally {
      setLoading(false)
    }
  }

  const handleStartOver = () => {
    setStarted(false)
    setMessages([])
    setInputValue('')
    setAgentResult(null)
    setSessionId('')
  }

  if (!started) {
    return <WelcomeScreen onStart={handleStart} />
  }

  const stage = agentResult?.conversation_stage || 'collecting_info'
  const collectedData = agentResult?.collected_data || {
    business_name: null,
    business_description: null,
    products: [],
    payment_methods: [],
    seo_keywords: [],
    contact_info: { email: null, phone: null },
    design_preferences: { color_scheme: null, layout: null }
  }
  const generatedWebsite = agentResult?.generated_website || null

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b px-6 py-4">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-3">
            <ShoppingCart className="h-6 w-6 text-teal-600" />
            <h1 className="text-xl font-bold text-gray-900">QuickShop Builder</h1>
          </div>
          <Button
            variant="outline"
            onClick={handleStartOver}
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Start Over
          </Button>
        </div>
      </header>

      {/* Progress Tracker */}
      <ProgressTracker stage={stage} collectedData={collectedData} />

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Chat Panel - Left 60% */}
        <div className="w-full lg:w-[60%] border-r bg-white flex flex-col">
          <ChatPanel
            messages={messages}
            inputValue={inputValue}
            onInputChange={setInputValue}
            onSend={handleSend}
            loading={loading}
          />
        </div>

        {/* Output Panel - Right 40% */}
        <div className="hidden lg:flex lg:w-[40%] bg-gray-50">
          <OutputPanel
            generatedWebsite={generatedWebsite}
            stage={stage}
          />
        </div>
      </div>

      {/* Mobile Output - Show in modal or separate view */}
      {generatedWebsite && (
        <div className="lg:hidden fixed bottom-4 right-4">
          <Button
            className="bg-teal-600 hover:bg-teal-700 shadow-lg"
            size="lg"
          >
            <Eye className="h-5 w-5 mr-2" />
            View Website
          </Button>
        </div>
      )}
    </div>
  )
}
