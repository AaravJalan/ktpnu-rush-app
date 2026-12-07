export default function NetworkingNightContent() {
  return (
    <div className="bg-transparent pt-6 pb-8 sm:pt-8 flex items-start px-4 sm:px-0">
      <div className="mx-auto max-w-7xl w-full sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-blue-200 bg-white px-5 pt-12 pb-8 sm:px-10 sm:pt-14 sm:pb-10 text-center shadow-lg">
          <div className="mx-auto w-full max-w-4xl">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900">
              Join us for
              <div className="mt-3">
                <span className="bg-gradient-to-r from-blue-600 to-blue-700 bg-clip-text text-transparent text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight">
                  Networking Night
                </span>
              </div>
            </h2>

            <div className="mt-8 space-y-6">
              <p className="text-base sm:text-lg leading-7 sm:leading-8 text-slate-700">
                Our first rush event is an exciting opportunity to connect with KTP members and experience our community firsthand. Get ready for engaging conversations and memorable moments!
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 pt-2 sm:pt-4">
                <div className="rounded-xl bg-blue-50 px-4 py-3 border border-blue-100">
                  <p className="text-sm font-semibold text-blue-600 uppercase tracking-wide mb-1">
                    Time
                  </p>
                  <p className="text-lg font-bold text-slate-900">7:00 PM</p>
                </div>
                <div className="rounded-xl bg-blue-50 px-4 py-3 border border-blue-100">
                  <p className="text-sm font-semibold text-blue-600 uppercase tracking-wide mb-1">
                    Location
                  </p>
                  <p className="text-lg font-bold text-slate-900">Tech L211</p>
                </div>
                <div className="rounded-xl bg-blue-50 px-4 py-3 border border-blue-100">
                  <p className="text-sm font-semibold text-blue-600 uppercase tracking-wide mb-1">
                    Dress Code
                  </p>
                  <p className="text-lg font-bold text-slate-900">Business Casual</p>
                </div>
              </div>

              <p className="text-sm sm:text-base leading-7 text-slate-600 pt-2">
                You'll have the opportunity to meet many KTP members, learn more about our organization, and hopefully move on to the next round. This is your chance to make a great first impression!
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
