import { ReactNode, useContext } from "react";
import { Disclosure } from "@headlessui/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/Components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/Components/ui/dropdown-menu";
import { Bars3Icon, XMarkIcon } from "@heroicons/react/24/outline";
import { signOut } from "firebase/auth";
import Logo from "@images/Logo.png";
import { FirebaseContext } from "@framework/FirebaseContext";

const DEFAULT_PFP =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#d3c6e4"><circle cx="12" cy="12" r="12" fill="#4e2a84"/><circle cx="12" cy="9" r="3.5" fill="#d3c6e4"/><path d="M5.5 19.5c1.5-3 4-4.5 6.5-4.5s5 1.5 6.5 4.5" fill="#d3c6e4"/></svg>'
  );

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
                  <div className="flex shrink-0 items-center pt-2">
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
                  <DropdownMenu>
                    <DropdownMenuTrigger className="ml-3 rounded-full" aria-label="Account menu">
                      <Avatar>
                        <AvatarImage src={pfp} className="object-cover" />
                        <AvatarFallback>{props.name?.[0] || "?"}</AvatarFallback>
                      </Avatar>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" sideOffset={8} className="rush-account-menu">
                      <DropdownMenuGroup>
                        <DropdownMenuItem className="rush-sign-out" onSelect={logOut}>
                          Sign out
                        </DropdownMenuItem>
                      </DropdownMenuGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <div className="-mr-2 flex items-center sm:hidden">
                  <Disclosure.Button className="inline-flex items-center justify-center rounded-md p-2 text-[#d3c6e4] hover:bg-[#352052] hover:text-white focus:outline-hidden focus:ring-2 focus:ring-[#b695e3]">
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
                    className="h-10 w-10 shrink-0 rounded-full object-cover"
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
                <div className="mt-3 px-4">
                  <Disclosure.Button
                    type="button"
                    onClick={logOut}
                    className="rush-sign-out"
                  >
                    Sign out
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
