import { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Mail, MapPin, ArrowRight } from 'lucide-react';
import { apiRequest } from '../api.ts';
import { PublicLayout } from '../components/PublicLayout.tsx';
import type { AcademicDate } from '../types.ts';

interface HomePageProps {
  currentPath: string;
  navigate: (path: string) => void;
}

export function HomePage({ currentPath, navigate }: HomePageProps) {
  const [academicDates, setAcademicDates] = useState<AcademicDate[]>([]);

  useEffect(() => {
    apiRequest<{ academic_dates: AcademicDate[] }>('/api/public/academic-dates')
      .then((res) => setAcademicDates(res.academic_dates))
      .catch(() => {});
  }, []);

  return (
    <PublicLayout currentPath={currentPath} navigate={navigate} backgroundStyle="campus">
      <div className="max-w-4xl mx-auto my-8 px-4">
        <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-2xl p-6 sm:p-10 space-y-8">
          <section className="text-center sm:text-left space-y-4">
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-800">
              Welcome to Class Scheduling System
            </h2>
            <p className="text-lg text-slate-500">
              Manage your class schedules efficiently across departments, batches, and rooms.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('/public-schedule')}
                className="inline-flex items-center gap-2 bg-[#e74c3c] hover:bg-[#c0392b] text-white font-semibold px-7 py-3.5 rounded-full shadow-lg transition transform hover:scale-[1.02] cursor-pointer"
              >
                <Calendar className="w-5 h-5" />
                View Class Schedules
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-6 py-3.5 rounded-full shadow transition cursor-pointer"
              >
                Staff Portal Login
              </button>
            </div>
          </section>

          {academicDates.length > 0 && (
            <section className="bg-indigo-50 border-l-4 border-indigo-600 rounded-xl p-5">
              <h3 className="text-base font-semibold text-indigo-900 mb-3 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-indigo-600" />
                Academic Calendar Dates
              </h3>
              <div className="grid sm:grid-cols-2 gap-3">
                {academicDates.map((ad) => (
                  <div
                    key={ad.date_id}
                    className="bg-white rounded-lg p-3 border border-indigo-100 shadow-xs"
                  >
                    <p className="font-semibold text-slate-800 text-sm">
                      {ad.academic_year} · {ad.semester}
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      {ad.start_date} to {ad.end_date}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="bg-white border-l-4 border-[#3498db] rounded-xl p-6 shadow-sm">
            <h3 className="text-xl font-bold text-slate-700 mb-3">About Us</h3>
            <p className="text-slate-600 leading-relaxed">
              The Class Scheduling System at Markos University is designed to streamline the
              process of managing academic schedules for students, faculty, and administrators. Our
              mission is to provide an intuitive platform that ensures efficient scheduling,
              reduces conflicts, and enhances the overall educational experience. We are committed
              to supporting the university community with innovative tools and reliable services.
            </p>
          </section>

          <section className="bg-white border-l-4 border-[#3498db] rounded-xl p-6 shadow-sm">
            <h3 className="text-xl font-bold text-slate-700 mb-4">Key Features</h3>
            <ul className="space-y-2.5 text-slate-700">
              {[
                'Real-time schedule updates for students and faculty.',
                'Automatic conflict detection and resolution for instructors, rooms, and sections.',
                'User-friendly interface with cascading department, batch, and section filters.',
                'Printable section timetables ready for notice boards and student handouts.',
                'Role-based administrative and department head planning workflows.',
              ].map((feature) => (
                <li key={feature} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="border-t border-slate-200 pt-6">
            <h3 className="text-xl font-bold text-slate-700 border-l-4 border-[#3498db] pl-3 mb-4">
              Contact Us
            </h3>
            <div className="space-y-2.5 text-slate-700 text-sm sm:text-base">
              <p className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#e74c3c]" />
                <span>Email: dessieaweke@gmail.com</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#e74c3c]" />
                <span>Email: yhalemayalu@gmail.com</span>
              </p>
              <p className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-[#e74c3c]" />
                <span>Address: Debre Markos University, Burie Campus, Burie Town, Ethiopia</span>
              </p>
            </div>
          </section>
        </div>
      </div>
    </PublicLayout>
  );
}
