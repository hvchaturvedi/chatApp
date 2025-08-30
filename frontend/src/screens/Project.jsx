import React, { useState, useEffect, useContext, useRef } from "react";
import { UserContext } from "../context/user.context";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "../config/axios";
import {
  initializeSocket,
  receiveMessage,
  sendMessage,
} from "../config/socket";
import Markdown from "markdown-to-jsx";
import hljs from "highlight.js";
import { getWebContainer } from "../config/webcontainer";

function SyntaxHighlightedCode(props) {
  const ref = useRef(null);

  React.useEffect(() => {
    if (ref.current && props.className?.includes("lang-") && window.hljs) {
      window.hljs.highlightElement(ref.current);
      ref.current.removeAttribute("data-highlighted");
    }
  }, [props.className, props.children]);

  return <code {...props} ref={ref} />;
}

const Project = () => {
  const location = useLocation();

  const [isSidePanelOpen, setIsSidePanelOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState(new Set());
  const [project, setProject] = useState(location.state.project);
  const [message, setMessage] = useState("");
  const { user } = useContext(UserContext);
  const messageBox = React.createRef();

  const [users, setUsers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [fileTree, setFileTree] = useState({});

  const [currentFile, setCurrentFile] = useState(null);
  const [openFiles, setOpenFiles] = useState([]);

  const [webContainer, setWebContainer] = useState(null);
  const [iframeUrl, setIframeUrl] = useState(null);

  const [runProcess, setRunProcess] = useState(null);

  const handleUserClick = (id) => {
    setSelectedUserId((prevSelectedUserId) => {
      const newSelectedUserId = new Set(prevSelectedUserId);
      if (newSelectedUserId.has(id)) {
        newSelectedUserId.delete(id);
      } else {
        newSelectedUserId.add(id);
      }
      return newSelectedUserId;
    });
  };

  function addCollaborators() {
    axios
      .put("/projects/add-user", {
        projectId: location.state.project._id,
        users: Array.from(selectedUserId),
      })
      .then((res) => {
        console.log(res.data);
        setIsModalOpen(false);
      })
      .catch((err) => {
        console.log(err);
      });
  }

  const send = () => {
    sendMessage("project-message", {
      message,
      sender: user,
    });
    setMessages((prevMessages) => [...prevMessages, { sender: user, message }]);
    setMessage("");
  };

  function WriteAiMessage(message) {
    const messageObject = JSON.parse(message);

    return (
      <div className="overflow-auto bg-[#0b1020]/90 border border-white/5 text-white rounded-lg p-3 shadow-lg">
        <Markdown
          children={messageObject.text}
          options={{
            overrides: {
              code: SyntaxHighlightedCode,
            },
          }}
        />
      </div>
    );
  }

  useEffect(() => {
    initializeSocket(project._id);

    if (!webContainer) {
      getWebContainer().then((container) => {
        setWebContainer(container);
        console.log("container started");
      });
    }

    receiveMessage("project-message", (data) => {
      console.log(data);

      if (data.sender._id == "ai") {
        const message = JSON.parse(data.message);

        console.log(message);

        webContainer?.mount(message.fileTree);

        if (message.fileTree) {
          setFileTree(message.fileTree || {});
        }
        setMessages((prevMessages) => [...prevMessages, data]);
      } else {
        setMessages((prevMessages) => [...prevMessages, data]);
      }
    });

    axios
      .get(`/projects/get-project/${location.state.project._id}`)
      .then((res) => {
        console.log(res.data.project);

        setProject(res.data.project);
        setFileTree(res.data.project.fileTree || {});
      });

    axios
      .get("/users/all")
      .then((res) => {
        setUsers(res.data.users);
      })
      .catch((err) => {
        console.log(err);
      });
  }, []);

  function saveFileTree(ft) {
    axios
      .put("/projects/update-file-tree", {
        projectId: project._id,
        fileTree: ft,
      })
      .then((res) => {
        console.log(res.data);
      })
      .catch((err) => {
        console.log(err);
      });
  }

  function scrollToBottom() {
    messageBox.current.scrollTop = messageBox.current.scrollHeight;
  }

  return (
    <main
      className="
        h-screen w-screen flex bg-[#0a0f1a]
        relative overflow-hidden text-gray-100
      "
    >
      {/* Background elements for chat-app vibe */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 -left-24 h-72 w-72 rounded-full bg-gradient-to-br from-indigo-500/20 via-blue-400/10 to-cyan-400/10 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-gradient-to-tl from-fuchsia-500/20 via-purple-400/10 to-indigo-400/10 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, white 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
      </div>

      {/* Left: Chat panel */}
      <section className="left relative flex flex-col h-screen min-w-[26rem] bg-white/5 backdrop-blur-lg border-r border-white/10">
        <header className="flex justify-between items-center p-3 px-4 w-full bg-white/5 backdrop-blur border-b border-white/10 sticky top-0">
          <button
            className="flex gap-2 items-center text-gray-200 hover:text-white transition"
            onClick={() => setIsModalOpen(true)}
            title="Add collaborator"
          >
            <i className="ri-user-add-fill mr-1"></i>
            <p className="font-medium">Add collaborator</p>
          </button>
          <button
            onClick={() => setIsSidePanelOpen(!isSidePanelOpen)}
            className="p-2 rounded-lg hover:bg-white/10 transition"
            title="Show collaborators"
          >
            <i className="ri-group-fill text-xl"></i>
          </button>
        </header>

        <div className="conversation-area pt-2 pb-16 flex-grow flex flex-col h-full relative">
          <div
            ref={messageBox}
            className="message-box p-3 flex-grow flex flex-col gap-2 overflow-auto max-h-full scrollbar-hide"
          >
            {messages.map((msg, index) => {
              const isSelf = msg.sender._id == user._id.toString();
              const isAI = msg.sender._id === "ai";
              return (
                <div
                  key={index}
                  className={`message flex max-w-[80%] ${
                    isSelf ? "ml-auto justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`
                      w-fit rounded-2xl px-3 py-2 shadow
                      ${
                        isAI
                          ? "bg-[#111827]/80 border border-white/10"
                          : isSelf
                          ? "bg-indigo-600 text-white"
                          : "bg-white/10 text-gray-100 border border-white/10"
                      }
                    `}
                  >
                    <small
                      className={`block opacity-70 text-[10px] mb-1 ${
                        isSelf ? "text-white/80" : "text-gray-300"
                      }`}
                    >
                      {msg.sender.email}
                    </small>
                    <div className="text-sm leading-relaxed">
                      {isAI ? (
                        WriteAiMessage(msg.message)
                      ) : (
                        <p className="whitespace-pre-wrap">{msg.message}</p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Input */}
          <div className="inputField w-full flex items-center gap-2 px-3 py-3 absolute bottom-0 bg-gradient-to-t from-[#0a0f1a] via-[#0a0f1a]/80 to-transparent">
            <div className="flex items-center gap-2 flex-grow bg-white/10 border border-white/10 rounded-2xl px-3">
              <i className="ri-chat-4-fill opacity-60"></i>
              <input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="p-3 bg-transparent text-gray-100 placeholder:text-gray-400 outline-none flex-grow"
                type="text"
                placeholder="Message #project"
              />
            </div>
            <button
              onClick={send}
              className="px-5 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] transition text-white font-medium shadow-lg shadow-indigo-600/20"
              title="Send"
            >
              <i className="ri-send-plane-2-fill"></i>
            </button>
          </div>
        </div>

        {/* Slide-in collaborators panel */}
        <div
          className={`
            sidePanel w-full h-full flex flex-col gap-2 bg-[#0e1526]/95
            absolute transition-transform duration-300 ease-out
            ${isSidePanelOpen ? "translate-x-0" : "-translate-x-full"} top-0
            border-r border-white/10
          `}
        >
          <header className="flex justify-between items-center px-4 p-3 bg-white/5 border-b border-white/10">
            <h1 className="font-semibold text-lg">Collaborators</h1>
            <button
              onClick={() => setIsSidePanelOpen(!isSidePanelOpen)}
              className="p-2 rounded-lg hover:bg-white/10 transition"
            >
              <i className="ri-close-fill text-2xl"></i>
            </button>
          </header>
          <div className="users flex flex-col gap-1 p-2">
            {project.users &&
              project.users.map((u) => {
                return (
                  <div
                    key={u._id}
                    className="user group cursor-pointer hover:bg-white/5 p-2 rounded-lg flex gap-3 items-center transition border border-transparent hover:border-white/10"
                  >
                    <div className="relative w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 grid place-items-center text-white text-sm font-semibold">
                      <i className="ri-user-fill"></i>
                    </div>
                    <h1 className="font-medium text-sm">{u.email}</h1>
                  </div>
                );
              })}
          </div>
        </div>
      </section>

      {/* Right: Explorer + Editor + Preview */}
      <section className="right bg-transparent flex-grow h-full flex">
        {/* Explorer */}
        <div className="explorer h-full max-w-64 min-w-56 bg-white/5 backdrop-blur border-r border-white/10">
          <div className="p-3 border-b border-white/10 flex items-center gap-2 text-sm opacity-80">
            <i className="ri-folders-fill"></i>
            <span>Files</span>
          </div>
          <div className="file-tree w-full">
            {Object.keys(fileTree).map((file, index) => (
              <button
                key={index}
                onClick={() => {
                  setCurrentFile(file);
                  setOpenFiles([...new Set([...openFiles, file])]);
                }}
                className="tree-element group cursor-pointer p-2 px-4 flex items-center gap-2 w-full text-left hover:bg-white/10 transition border-b border-white/5"
              >
                <i className="ri-file-code-line opacity-60 group-hover:opacity-100"></i>
                <p className="font-medium text-sm truncate">{file}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Editor */}
        <div className="code-editor flex flex-col flex-grow h-full">
          <div className="top flex justify-between w-full bg-white/5 backdrop-blur border-b border-white/10">
            <div className="files flex overflow-auto">
              {openFiles.map((file, index) => (
                <div
                  key={index}
                  className={`open-file flex items-center gap-2 px-3 py-2 border-r border-white/10 cursor-pointer transition ${
                    currentFile === file
                      ? "bg-indigo-600/20 text-white"
                      : "hover:bg-white/10 text-gray-200"
                  }`}
                >
                  {/* Click tab to switch file */}
                  <span
                    onClick={() => setCurrentFile(file)}
                    className="flex items-center gap-2 flex-grow truncate max-w-[18ch]"
                    title={file}
                  >
                    <i className="ri-sticky-note-line"></i>
                    <p className="font-medium text-sm truncate">{file}</p>
                  </span>

                  {/* ❌ Close button */}
                  <button
                    onClick={() => {
                      setOpenFiles(openFiles.filter((f) => f !== file));
                      if (currentFile === file) {
                        setCurrentFile(null);
                      }
                    }}
                    className="ml-2 p-1 rounded hover:bg-white/20"
                    title="Close file"
                  >
                    <i className="ri-close-fill text-lg"></i>
                  </button>
                </div>
              ))}
            </div>

            <div className="actions flex gap-2 p-2">
              <button
                onClick={async () => {
                  await webContainer.mount(fileTree);

                  const installProcess = await webContainer.spawn("npm", [
                    "install",
                  ]);

                  installProcess.output.pipeTo(
                    new WritableStream({
                      write(chunk) {
                        console.log(chunk);
                      },
                    })
                  );

                  if (runProcess) {
                    runProcess.kill();
                  }

                  let tempRunProcess = await webContainer.spawn("npm", [
                    "start",
                  ]);

                  tempRunProcess.output.pipeTo(
                    new WritableStream({
                      write(chunk) {
                        console.log(chunk);
                      },
                    })
                  );

                  setRunProcess(tempRunProcess);

                  webContainer.on("server-ready", (port, url) => {
                    console.log(port, url);
                    setIframeUrl(url);
                  });
                }}
                className="p-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition shadow shadow-emerald-600/20"
              >
                <i className="ri-play-fill mr-1" /> Run
              </button>
            </div>
          </div>

          <div className="bottom flex flex-grow max-w-full overflow-auto">
            {fileTree[currentFile] && (
              <div className="code-editor-area h-full overflow-auto flex-grow bg-[#0e1526]">
                <pre className="hljs h-full">
                  <code
                    className="hljs h-full outline-none block p-4 text-sm"
                    contentEditable
                    suppressContentEditableWarning
                    onBlur={(e) => {
                      const updatedContent = e.target.innerText;
                      const ft = {
                        ...fileTree,
                        [currentFile]: {
                          file: {
                            contents: updatedContent,
                          },
                        },
                      };
                      setFileTree(ft);
                      saveFileTree(ft);
                    }}
                    dangerouslySetInnerHTML={{
                      __html: hljs.highlight(
                        "javascript",
                        fileTree[currentFile].file.contents
                      ).value,
                    }}
                    style={{
                      whiteSpace: "pre-wrap",
                      paddingBottom: "25rem",
                      counterSet: "line-numbering",
                    }}
                  />
                </pre>
              </div>
            )}
          </div>
        </div>

        {/* Live Preview */}
        {iframeUrl && webContainer && (
          <div className="flex min-w-96 flex-col h-full border-l border-white/10 bg-white/5 backdrop-blur">
            <div className="address-bar border-b border-white/10">
              <input
                type="text"
                onChange={(e) => setIframeUrl(e.target.value)}
                value={iframeUrl}
                className="w-full p-2 px-4 bg-transparent placeholder:text-gray-400 outline-none"
              />
            </div>
            <iframe
              src={iframeUrl}
              className="w-full h-full bg-[#0a0f1a]"
              title="Preview"
            ></iframe>
          </div>
        )}
      </section>

      {/* Collaborator Select Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-[#0e1526] border border-white/10 p-4 rounded-xl w-[28rem] max-w-full relative shadow-2xl">
            <header className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">Select Users</h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-lg hover:bg-white/10 transition"
              >
                <i className="ri-close-fill text-2xl"></i>
              </button>
            </header>

            <div className="users-list flex flex-col gap-2 mb-16 max-h-96 overflow-auto pr-1">
              {users.map((u) => (
                <div
                  key={u._id}
                  className={`user cursor-pointer hover:bg-white/10 ${
                    Array.from(selectedUserId).indexOf(u._id) != -1
                      ? "bg-white/10"
                      : ""
                  } p-2 flex gap-3 items-center rounded-lg border border-white/10 transition`}
                  onClick={() => handleUserClick(u._id)}
                >
                  <div className="aspect-square relative rounded-full w-10 h-10 grid place-items-center text-white bg-gradient-to-br from-indigo-500 to-purple-600">
                    <i className="ri-user-fill"></i>
                  </div>
                  <h1 className="font-medium">{u.email}</h1>
                </div>
              ))}
            </div>

            <button
              onClick={addCollaborators}
              className="absolute bottom-4 left-1/2 -translate-x-1/2 px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition shadow shadow-indigo-600/20"
            >
              Add Collaborators
            </button>
          </div>
        </div>
      )}
    </main>
  );
};

export default Project;
