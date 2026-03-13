/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Star, Info, Shield, Menu, X, ChevronRight, Users } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { io } from 'socket.io-client';

// Local proxy endpoint to avoid CORS issues
const BLOGS_API_URL = '/api/blogs';

// Initialize socket
const socket = io();

interface Blog {
  id: number;
  content: string;
}

interface RatingStats {
  totalCount: number;
  averageRating: number;
}

const Modal = ({ isOpen, onClose, title, children }: { isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode }) => (
  <AnimatePresence>
    {isOpen && (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-emerald-100"
        >
          <div className="flex items-center justify-between p-6 border-b border-emerald-50 bg-emerald-50/30">
            <h2 className="text-xl font-bold text-black">{title}</h2>
            <button onClick={onClose} className="p-2 hover:bg-emerald-100 rounded-full transition-colors">
              <X className="w-6 h-6 text-black" />
            </button>
          </div>
          <div className="p-8 text-black leading-relaxed">
            {children}
          </div>
        </motion.div>
      </div>
    )}
  </AnimatePresence>
);

export default function App() {
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [stats, setStats] = useState<RatingStats>({ totalCount: 0, averageRating: 0 });
  const [selectedBlog, setSelectedBlog] = useState<Blog | null>(null);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    // Listen for live rating updates
    socket.on('rating:stats', (newStats: RatingStats) => {
      setStats(newStats);
    });

    return () => {
      socket.off('rating:stats');
    };
  }, []);

  const handleRate = (value: number) => {
    setRating(value);
    socket.emit('rating:submit', value);
  };

  const fetchBlogs = async () => {
    try {
      const response = await fetch(BLOGS_API_URL);
      const csvText = await response.text();
      
      const lines = csvText.split(/\r?\n/).map(l => l.trim()).filter(l => l !== '');
      const groupedBlogs: Blog[] = [];
      let currentBlog: Blog | null = null;

      lines.forEach(line => {
        const cleanLine = line.replace(/^"(.*)"$/, '$1').replace(/""/g, '"');
        // Check if line is just a number or starts with "Number." or "Number "
        const match = cleanLine.match(/^(\d+)(\.|\s|$)/);
        
        // If it's a number marker and the rest of the line is short or empty, it's a header
        // Or if it's just a number.
        if (match && (cleanLine.length < 10 || cleanLine === match[1] || cleanLine === match[1] + '.')) {
          const id = parseInt(match[1]);
          currentBlog = { id, content: '' };
          groupedBlogs.push(currentBlog);
        } else if (currentBlog) {
          currentBlog.content += (currentBlog.content ? '\n' : '') + cleanLine;
        } else {
          // If no marker found yet, create one
          currentBlog = { id: groupedBlogs.length + 1, content: cleanLine };
          groupedBlogs.push(currentBlog);
        }
      });
      
      // Filter out blogs with empty content (just the number marker)
      const finalBlogs = groupedBlogs.filter(b => b.content.trim() !== '');
      setBlogs(finalBlogs);
    } catch (error) {
      console.error('Error fetching blogs:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBlogs();
    const interval = setInterval(fetchBlogs, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen bg-white font-sans selection:bg-emerald-100">
      {/* Navigation */}
      <nav className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-emerald-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-20 items-center">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-200">
                <span className="text-white font-black text-xl">ED</span>
              </div>
              <h1 className="text-2xl font-black tracking-tighter text-black">
                EDU <span className="text-emerald-500">DINSI</span>
              </h1>
            </div>

            {/* Desktop Nav */}
            <div className="hidden md:flex items-center gap-8">
              <button 
                onClick={() => setIsAboutOpen(true)}
                className="flex items-center gap-2 text-sm font-semibold text-black hover:text-emerald-600 transition-colors"
              >
                <Info className="w-4 h-4" /> About Us
              </button>
              <button 
                onClick={() => setIsPrivacyOpen(true)}
                className="flex items-center gap-2 text-sm font-semibold text-black hover:text-emerald-600 transition-colors"
              >
                <Shield className="w-4 h-4" /> Privacy & Terms
              </button>
            </div>

            {/* Mobile Menu Toggle */}
            <button 
              className="md:hidden p-2 text-black"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
            >
              {isMenuOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        <AnimatePresence>
          {isMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="md:hidden bg-white border-b border-emerald-100 p-4 space-y-4"
            >
              <button 
                onClick={() => { setIsAboutOpen(true); setIsMenuOpen(false); }}
                className="flex items-center gap-3 w-full p-3 rounded-xl hover:bg-emerald-50 text-black font-semibold"
              >
                <Info className="w-5 h-5 text-emerald-500" /> About Us
              </button>
              <button 
                onClick={() => { setIsPrivacyOpen(true); setIsMenuOpen(false); }}
                className="flex items-center gap-3 w-full p-3 rounded-xl hover:bg-emerald-50 text-black font-semibold"
              >
                <Shield className="w-5 h-5 text-emerald-500" /> Privacy & Terms
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* Hero Section */}
      <header className="relative py-12 sm:py-20 overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-4xl h-full opacity-10 pointer-events-none">
          <div className="absolute top-10 left-10 w-64 h-64 bg-emerald-400 rounded-full blur-3xl" />
          <div className="absolute bottom-10 right-10 w-96 h-96 bg-emerald-200 rounded-full blur-3xl" />
        </div>
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <span className="inline-block px-4 py-1.5 mb-6 text-xs font-bold uppercase tracking-widest text-emerald-700 bg-emerald-100 rounded-full">
              Live from Google Sheets
            </span>
            <h2 className="text-5xl sm:text-7xl font-black text-black tracking-tight mb-6">
              Welcome to <span className="text-emerald-500">EDU DINSI</span>
            </h2>
            <p className="text-lg sm:text-xl text-black/60 max-w-2xl mx-auto leading-relaxed">
              Explore the latest insights and educational blogs, updated in real-time.
            </p>
          </motion.div>
        </div>
      </header>

      {/* Featured Blog (First Blog) */}
      {!loading && blogs.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -5, scale: 1.01 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
            onClick={() => setSelectedBlog(blogs[0])}
            className="relative overflow-hidden bg-emerald-900 rounded-[2.5rem] p-8 sm:p-16 shadow-2xl shadow-emerald-200 cursor-pointer group min-h-[400px] flex items-center"
          >
            {/* Background Image with Blur */}
            <div className="absolute inset-0 z-0">
              <img 
                src={`https://picsum.photos/seed/${blogs[0].id}/1200/800`} 
                alt="Featured background"
                className="w-full h-full object-cover opacity-40 group-hover:scale-110 transition-transform duration-700 blur-[2px]"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-950 via-emerald-900/80 to-transparent" />
            </div>

            <div className="relative z-10 max-w-3xl">
              <span className="inline-block px-3 py-1 mb-6 text-[10px] font-black uppercase tracking-[0.2em] text-emerald-100 bg-emerald-600/50 rounded-lg backdrop-blur-md">
                Featured Post
              </span>
              <h3 className="text-3xl sm:text-5xl font-black text-white mb-8 leading-tight group-hover:text-emerald-200 transition-colors">
                {blogs[0].content.split('\n')[0]}
              </h3>
              <p className="text-emerald-50/90 text-lg sm:text-xl leading-relaxed mb-10 line-clamp-3">
                {blogs[0].content.split('\n').slice(1).join('\n') || blogs[0].content}
              </p>
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white font-bold border border-white/10">
                  D
                </div>
                <div>
                  <p className="text-white font-bold">Disas Dinsitha</p>
                  <p className="text-emerald-200/70 text-xs">Founder & Author</p>
                </div>
              </div>
            </div>
          </motion.div>
        </section>
      )}

      {/* Blog Feed */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-24">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <div className="w-12 h-12 border-4 border-emerald-100 border-t-emerald-500 rounded-full animate-spin" />
            <p className="text-emerald-600 font-bold animate-pulse">Fetching latest blogs...</p>
          </div>
        ) : (
          <>
            <h4 className="text-xs font-black uppercase tracking-[0.3em] text-emerald-600 mb-12 flex items-center gap-4">
              Latest Articles <div className="h-px flex-1 bg-emerald-100" />
            </h4>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {blogs.slice(1).map((blog, index) => (
                <motion.article
                  key={blog.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  whileHover={{ y: -12, scale: 1.02 }}
                  viewport={{ once: true }}
                  transition={{ 
                    delay: index * 0.05,
                    type: "spring",
                    stiffness: 300,
                    damping: 20
                  }}
                  onClick={() => setSelectedBlog(blog)}
                  className="group relative overflow-hidden bg-white rounded-[2rem] border border-emerald-100 hover:border-emerald-300 hover:shadow-2xl hover:shadow-emerald-500/10 transition-all duration-500 cursor-pointer flex flex-col h-full"
                >
                  {/* Card Background Image */}
                  <div className="absolute top-0 left-0 w-full h-32 z-0 overflow-hidden">
                    <img 
                      src={`https://picsum.photos/seed/${blog.id}/600/400`} 
                      alt="Blog background"
                      className="w-full h-full object-cover opacity-20 group-hover:opacity-40 group-hover:scale-110 transition-all duration-700 blur-[1px]"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent to-white" />
                  </div>

                  <div className="relative z-10 p-8 flex flex-col h-full">
                    <div className="flex items-center justify-between mb-8">
                      <div className="w-12 h-12 bg-white/80 backdrop-blur-md rounded-2xl flex items-center justify-center text-emerald-600 font-black text-xl shadow-sm group-hover:bg-emerald-500 group-hover:text-white transition-all duration-300 transform group-hover:rotate-6 border border-emerald-50">
                        {blog.id}
                      </div>
                      <div className="flex items-center gap-2 px-3 py-1 bg-white/80 backdrop-blur-md rounded-full border border-emerald-50">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">Blog Post</span>
                      </div>
                    </div>
                    
                    <div className="flex-1">
                      <p className="text-xl text-black leading-relaxed font-bold whitespace-pre-line line-clamp-4 group-hover:text-emerald-900 transition-colors">
                        {blog.content}
                      </p>
                    </div>
                    
                    <div className="mt-8 pt-6 border-t border-emerald-50 flex items-center justify-between">
                      <div className="flex items-center text-emerald-600 font-bold text-xs gap-1 group-hover:gap-2 transition-all">
                        Read More <ChevronRight className="w-4 h-4" />
                      </div>
                      <div className="text-[10px] font-bold text-black/20 uppercase tracking-widest">
                        {blog.content.split(' ').length} Words
                      </div>
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>

            {blogs.length <= 1 && !loading && blogs.length !== 0 && (
              <div className="text-center py-16 bg-emerald-50/50 rounded-[2rem] border border-dashed border-emerald-100 mt-8">
                <p className="text-emerald-400 font-bold text-sm tracking-widest uppercase">More articles coming soon</p>
              </div>
            )}
            
            {blogs.length === 0 && !loading && (
              <div className="text-center py-24 bg-emerald-50 rounded-[2rem] border border-dashed border-emerald-200 mt-8">
                <p className="text-emerald-700 font-black text-xl">No blogs found in the sheet yet.</p>
                <p className="text-emerald-600/60 mt-2">Check back later for updates!</p>
              </div>
            )}
          </>
        )}
      </main>

      {/* Rating Section */}
      <section className="bg-emerald-50 py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
          >
            <h3 className="text-3xl sm:text-4xl font-black text-black mb-4">Rate Your Experience</h3>
            <p className="text-black/60 mb-8 font-medium">How are you enjoying EDU DINSI?</p>
            
            {/* Live Stats Display */}
            <div className="flex flex-wrap justify-center gap-8 mb-12">
              <div className="bg-white px-8 py-4 rounded-2xl shadow-sm border border-emerald-100">
                <div className="text-3xl font-black text-emerald-600">{stats.averageRating}</div>
                <div className="text-[10px] font-bold text-black/40 uppercase tracking-widest mt-1">Average Rating</div>
              </div>
              <div className="bg-white px-8 py-4 rounded-2xl shadow-sm border border-emerald-100">
                <div className="text-3xl font-black text-emerald-600 flex items-center justify-center gap-2">
                  <Users className="w-6 h-6" /> {stats.totalCount}
                </div>
                <div className="text-[10px] font-bold text-black/40 uppercase tracking-widest mt-1">Total Ratings</div>
              </div>
            </div>

            <div className="flex justify-center gap-4 sm:gap-6">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  onClick={() => handleRate(star)}
                  className="transition-transform hover:scale-125 active:scale-95"
                >
                  <Star
                    className={`w-12 h-12 sm:w-16 sm:h-16 transition-colors ${
                      (hoverRating || rating) >= star 
                        ? 'fill-emerald-500 text-emerald-500' 
                        : 'text-emerald-200'
                    }`}
                  />
                </button>
              ))}
            </div>
            
            {rating > 0 && (
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-8 text-emerald-600 font-black text-xl"
              >
                Thank you for giving us {rating} stars!
              </motion.p>
            )}
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-emerald-100 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="flex flex-col sm:flex-row justify-center items-center gap-8 mb-8">
            <button 
              onClick={() => setIsAboutOpen(true)}
              className="px-6 py-2 rounded-full border border-emerald-100 hover:bg-emerald-50 text-black font-bold transition-all"
            >
              About Us
            </button>
            <button 
              onClick={() => setIsPrivacyOpen(true)}
              className="px-6 py-2 rounded-full border border-emerald-100 hover:bg-emerald-50 text-black font-bold transition-all"
            >
              Privacy & Terms
            </button>
          </div>
          <p className="text-black/40 text-sm font-medium">
            &copy; {new Date().getFullYear()} EDU DINSI. All rights reserved.
          </p>
        </div>
      </footer>

      {/* Modals */}
      <Modal 
        isOpen={!!selectedBlog} 
        onClose={() => setSelectedBlog(null)} 
        title={`Blog Post #${selectedBlog?.id}`}
      >
        <div className="max-h-[70vh] overflow-y-auto pr-2 custom-scrollbar">
          <h3 className="text-2xl font-black text-emerald-600 mb-6 leading-tight">
            {selectedBlog?.content.split('\n')[0]}
          </h3>
          <p className="text-lg text-black leading-relaxed whitespace-pre-line">
            {selectedBlog?.content.split('\n').slice(1).join('\n') || selectedBlog?.content}
          </p>
          <div className="mt-10 pt-6 border-t border-emerald-50 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 font-bold">
                D
              </div>
              <span className="text-sm font-bold text-black/60">Disas Dinsitha</span>
            </div>
            <button 
              onClick={() => setSelectedBlog(null)}
              className="px-6 py-2 bg-emerald-500 text-white font-bold rounded-xl hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-200"
            >
              Close Article
            </button>
          </div>
        </div>
      </Modal>

      <Modal 
        isOpen={isAboutOpen} 
        onClose={() => setIsAboutOpen(false)} 
        title="About Us"
      >
        <div className="space-y-4">
          <p className="text-lg font-bold text-emerald-600">Hello there!</p>
          <p className="text-xl font-medium">
            I am Disas. I have made this website. I am 12 years old coder. My name is A.Disas Dinsitha.
          </p>
          <div className="pt-4 border-t border-emerald-50">
            <p className="text-sm text-black/60 italic">
              "Coding is my passion, and EDU DINSI is my first major project to share knowledge with the world."
            </p>
          </div>
        </div>
      </Modal>

      <Modal 
        isOpen={isPrivacyOpen} 
        onClose={() => setIsPrivacyOpen(false)} 
        title="Privacy & Terms"
      >
        <div className="space-y-6 text-sm">
          <section>
            <h4 className="font-bold text-emerald-600 uppercase tracking-wider mb-2">Privacy Policy</h4>
            <p>At EDU DINSI, we respect your privacy. We do not collect any personal data from our visitors. The content you see is fetched live from our public Google Sheets database.</p>
          </section>
          <section>
            <h4 className="font-bold text-emerald-600 uppercase tracking-wider mb-2">Terms of Use</h4>
            <p>All content provided on EDU DINSI is for educational purposes. You are free to read and share our blogs, provided you credit the original source.</p>
          </section>
          <section>
            <h4 className="font-bold text-emerald-600 uppercase tracking-wider mb-2">Content Updates</h4>
            <p>Our blogs are updated in real-time. While we strive for accuracy, content is subject to change as we update our database.</p>
          </section>
        </div>
      </Modal>
    </div>
  );
}
