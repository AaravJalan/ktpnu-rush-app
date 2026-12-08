import { Fragment, ReactNode, useContext } from "react";
import { Disclosure, Menu, Transition } from "@headlessui/react";
import { Bars3Icon, XMarkIcon } from "@heroicons/react/24/outline";
import { signOut } from "firebase/auth";
import Logo from "@images/Logo.png";
import { FirebaseContext } from "@framework/FirebaseContext";

const DEFAULT_PFP =
  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTt1ceyneFkZchgkrwN7dZxWNl_C5Dctvc5BzNh_rEzPQ&s";

export default function PortalNav(props: {
  tabs: { key: string; name: string }[];
  active: string;
  onSelect: (key: string) => void;
  pfp?: string;
  name?: string;
  email?: string;
  children?: ReactNode;
}) {
  const { auth } = useContext(FirebaseContext);
  const pfp = props.pfp || DEFAULT_PFP;
  const logOut = () => signOut(auth).then(() => (window.location.href = "/"));

  return (
    <div className="ktp-rush relative z-20 shrink-0" style={{ minHeight: 0 }}>
      <Disclosure as="nav" className="rush-nav border-b">
        {({ open }) => (
          <>
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="flex h-16 justify-between">
                <div className="flex">
                  <div className="flex flex-shrink-0 items-center pt-2">
                    <a href="https://www.ktpnu.com">
                      <img
                        className="h-8 w-auto brightness-0 invert"
                        src={Logo}
                        alt="KTP Northwestern"
                      />
                    </a>
                  </div>
                  <div className="hidden sm:-my-px sm:ml-6 sm:flex sm:space-x-8">
                    {props.tabs.map((tab) => (
                      <a
                        key={tab.key}
                        href="#"
                        onClick={(e) => {
                          e.preventDefault();
                          props.onSelect(tab.key);
                        }}
                        className={`inline-flex items-center border-b-2 px-1 pt-1 text-sm font-medium ${
                          props.active === tab.key
                            ? "rush-nav-active border-[#d8c4ff] text-white"
                            : "border-transparent hover:border-[#836eaa] hover:text-white"
                        }`}
                        aria-current={
                          props.active === tab.key ? "page" : undefined
                        }
                      >
                        {tab.name}
                      </a>
                    ))}
                  </div>
                </div>
                <div className="flex flex-1 items-center justify-end">
                  {props.children}
                </div>
                <div className="hidden sm:ml-6 sm:flex sm:items-center">
                  <Menu as="div" className="relative ml-3">
                    <Menu.Button className="flex max-w-xs items-center rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-[#b695e3] focus:ring-offset-2 focus:ring-offset-[#211235]">
                      <span className="sr-only">Open user menu</span>
                      <img
                        className="h-8 w-8 rounded-full object-cover"
                        src={pfp}
                        alt=""
                      />
                    </Menu.Button>
                    <Transition
                      as={Fragment}
                      enter="transition ease-out duration-200"
                      enterFrom="transform opacity-0 scale-95"
                      enterTo="transform opacity-100 scale-100"
                      leave="transition ease-in duration-75"
                      leaveFrom="transform opacity-100 scale-100"
                      leaveTo="transform opacity-0 scale-95"
                    >
                      <Menu.Items className="rush-menu absolute right-0 z-10 mt-2 w-48 origin-top-right rounded-md bg-white py-1 shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none">
                        <Menu.Item>
                          <button
                            onClick={logOut}
                            className="rush-menu-item block w-full px-4 py-2 text-left text-sm text-gray-900"
                          >
                            Sign Out
                          </button>
                        </Menu.Item>
                      </Menu.Items>
                    </Transition>
                  </Menu>
                </div>
                <div className="-mr-2 flex items-center sm:hidden">
                  <Disclosure.Button className="inline-flex items-center justify-center rounded-md p-2 text-[#d3c6e4] hover:bg-[#352052] hover:text-white focus:outline-none focus:ring-2 focus:ring-[#b695e3]">
                    <span className="sr-only">Open main menu</span>
                    {open ? (
                      <XMarkIcon className="block h-6 w-6" aria-hidden="true" />
                    ) : (
                      <Bars3Icon className="block h-6 w-6" aria-hidden="true" />
                    )}
                  </Disclosure.Button>
                </div>
              </div>
            </div>

            <Disclosure.Panel className="rush-nav-panel sm:hidden border-t">
              <div className="space-y-1 pt-2 pb-3">
                {props.tabs.map((tab) => (
                  <Disclosure.Button
                    key={tab.key}
                    as="a"
                    href="#"
                    onClick={() => props.onSelect(tab.key)}
                    className={`block border-l-4 py-2 pl-3 pr-4 text-base font-medium ${
                      props.active === tab.key
                        ? "border-[#d8c4ff] bg-[#352052] text-white"
                        : "border-transparent text-[#d3c6e4] hover:border-[#836eaa] hover:bg-[#352052] hover:text-white"
                    }`}
                    aria-current={props.active === tab.key ? "page" : undefined}
                  >
                    {tab.name}
                  </Disclosure.Button>
                ))}
              </div>
              <div className="border-t border-[#a18aba66] pt-4 pb-3">
                <div className="flex items-center px-4">
                  <img
                    className="h-10 w-10 flex-shrink-0 rounded-full object-cover"
                    src={pfp}
                    alt=""
                  />
                  <div className="ml-3">
                    <div className="text-base font-medium text-white">
                      {props.name}
                    </div>
                    <div className="text-sm font-medium text-[#d3c6e4]">
                      {props.email}
                    </div>
                  </div>
                </div>
                <div className="mt-3 space-y-1">
                  <Disclosure.Button
                    as="a"
                    href="#"
                    onClick={logOut}
                    className="block px-4 py-2 text-base font-medium text-[#d3c6e4] hover:bg-[#352052] hover:text-white"
                  >
                    Sign Out
                  </Disclosure.Button>
                </div>
              </div>
            </Disclosure.Panel>
          </>
        )}
      </Disclosure>
    </div>
  );
}
