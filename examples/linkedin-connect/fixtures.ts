/**
 * Regression fixture library for the LinkedIn Connect-with-Note workflow.
 *
 * Each fixture captures a real historical LinkedIn DOM shape (or drift case) so
 * any future change to the flow or package is verified against every past shape.
 */

import type { DomFixture } from '../../src/index.js';

export const LINKEDIN_CONNECT_FIXTURES: readonly DomFixture[] = [
  {
    id: 'direct-connect-role-dialog-textarea',
    description:
      'Direct Connect -> <div role="dialog"> -> <button aria-label="Add a note"> -> <textarea>',
    capturedAt: '2026-01-15',
    input: { message: 'Great meeting you at the event!' },
    html: `
      <main>
        <h1>Jane Doe</h1>
        <button aria-label="Invite Jane Doe to connect">Connect</button>
      </main>
    `,
    setup: doc => {
      doc
        .querySelector('button[aria-label="Invite Jane Doe to connect"]')!
        .addEventListener('click', () => {
          doc.body.insertAdjacentHTML(
            'beforeend',
            `<div role="dialog" id="invite-choice">
               <button aria-label="Add a note">Add a note</button>
               <button>Send without a note</button>
             </div>`
          );
          doc
            .querySelector('button[aria-label="Add a note"]')!
            .addEventListener('click', () => {
              doc.getElementById('invite-choice')!.remove();
              doc.body.insertAdjacentHTML(
                'beforeend',
                `<div role="dialog" id="invite-note">
                   <textarea id="custom-message"></textarea>
                   <button>Send</button>
                 </div>`
              );
            });
        });
    },
    verify: doc => {
      const ta = doc.getElementById('custom-message') as HTMLTextAreaElement;
      if (!ta || ta.value !== 'Great meeting you at the event!') {
        throw new Error(`Expected textarea value to be filled, got "${ta?.value}"`);
      }
    },
  },
  {
    id: 'add-a-note-anchor-ab-test',
    description:
      'LinkedIn A/B test: "Add a note" rendered as a bare <a> instead of <button>',
    capturedAt: '2026-03-10',
    input: { message: 'Hello from anchor A/B test!' },
    html: `
      <main>
        <h1>Jane Doe</h1>
        <button aria-label="Invite Jane Doe to connect">Connect</button>
      </main>
    `,
    setup: doc => {
      doc.querySelector('button')!.addEventListener('click', () => {
        const dialog = doc.createElement('div');
        dialog.setAttribute('role', 'dialog');
        dialog.innerHTML = `<a href="/in/jane-doe/"><span><span>Add a note</span></span></a>`;
        doc.body.appendChild(dialog);
        dialog.querySelector('a')!.addEventListener('click', e => {
          e.preventDefault();
          dialog.innerHTML = `<textarea id="note-box"></textarea>`;
        });
      });
    },
    verify: doc => {
      const ta = doc.getElementById('note-box') as HTMLTextAreaElement;
      if (!ta || ta.value !== 'Hello from anchor A/B test!') {
        throw new Error('Expected textarea to be filled after clicking <a> Add a note');
      }
    },
  },
  {
    id: 'native-dialog-contenteditable-editor',
    description:
      'LinkedIn DOM drift: native <dialog data-testid="dialog"> (no role) + ProseMirror contenteditable div (no <textarea>)',
    capturedAt: '2026-09-22',
    input: { message: 'Filled via contenteditable!' },
    html: `
      <main>
        <h1>Jane Doe</h1>
        <button aria-label="Invite Jane Doe to connect">Connect</button>
      </main>
    `,
    setup: doc => {
      doc.querySelector('button')!.addEventListener('click', () => {
        doc.body.insertAdjacentHTML(
          'beforeend',
          `<dialog data-testid="dialog" open>
             <div contenteditable="true" role="textbox" id="prosemirror-note"></div>
           </dialog>`
        );
      });
    },
    verify: doc => {
      const editor = doc.getElementById('prosemirror-note')!;
      if (editor.textContent !== 'Filled via contenteditable!') {
        throw new Error(`Expected contenteditable to be filled, got "${editor.textContent}"`);
      }
    },
  },
  {
    id: 'more-dropdown-connect-diff',
    description:
      'Connect hidden behind "More actions" dropdown with no stable menu-item classes',
    capturedAt: '2026-06-01',
    input: { message: 'Found via More menu!' },
    html: `
      <main>
        <h1>Jane Doe</h1>
        <button aria-label="More actions">More</button>
        <div id="dropdown-portal"></div>
      </main>
    `,
    setup: doc => {
      doc.querySelector('button[aria-label="More actions"]')!.addEventListener(
        'click',
        () => {
          const portal = doc.getElementById('dropdown-portal')!;
          portal.innerHTML = `
            <div class="hashed-menu-9x8a">
              <div class="hashed-item-1b2c" id="connect-row">
                <span class="hashed-label">Connect</span>
              </div>
            </div>
          `;
          portal.querySelector('#connect-row')!.addEventListener('click', () => {
            doc.body.insertAdjacentHTML(
              'beforeend',
              `<dialog open><textarea id="more-note"></textarea></dialog>`
            );
          });
        }
      );
    },
    verify: doc => {
      const ta = doc.getElementById('more-note') as HTMLTextAreaElement;
      if (!ta || ta.value !== 'Found via More menu!') {
        throw new Error('Expected note inside dialog opened from More dropdown');
      }
    },
  },
  {
    id: 'ignores-preexisting-messaging-dialog-and-suggestion-rail',
    description:
      'Ignores decoy Connect in "People you may know" rail and pre-existing messaging overlay textarea',
    capturedAt: '2026-10-05',
    input: { message: 'Targeted invite note' },
    html: `
      <div role="dialog" id="messaging-overlay">
        <textarea id="chat-input"></textarea>
      </div>
      <main>
        <h1>Jane Doe</h1>
        <button id="real-connect" aria-label="Invite Jane Doe to connect">Connect</button>
      </main>
      <aside>
        <h2>People you may know</h2>
        <a href="/in/decoy-1/">Decoy One</a>
        <a href="/in/decoy-2/">Decoy Two</a>
        <button id="decoy-connect">Connect</button>
      </aside>
    `,
    setup: doc => {
      doc.getElementById('decoy-connect')!.addEventListener('click', () => {
        throw new Error('Must not click decoy Connect button inside suggestion rail');
      });
      doc.getElementById('real-connect')!.addEventListener('click', () => {
        doc.body.insertAdjacentHTML(
          'beforeend',
          `<div role="dialog" id="invite-modal"><textarea id="invite-note"></textarea></div>`
        );
      });
    },
    verify: doc => {
      const chat = doc.getElementById('chat-input') as HTMLTextAreaElement;
      const note = doc.getElementById('invite-note') as HTMLTextAreaElement;
      if (chat.value !== '') {
        throw new Error('Must not fill pre-existing messaging overlay textarea');
      }
      if (note.value !== 'Targeted invite note') {
        throw new Error('Expected new invite modal textarea to be filled');
      }
    },
  },
  {
    id: 'guard-first-degree-connected',
    description: 'Already 1st-degree connection triggers early-exit guard',
    expectOutcome: 'guarded',
    expectGuardId: 'already-connected',
    html: `<div><h1>Jane Doe</h1><span>1st</span><button>Connect</button></div>`,
  },
  {
    id: 'guard-pending-invite',
    description: 'Already pending invite triggers early-exit guard',
    expectOutcome: 'guarded',
    expectGuardId: 'invite-pending',
    html: `<div><h1>Jane Doe</h1><button>Pending</button></div>`,
  },
  {
    id: 'drift-missing-note-input',
    description:
      'Simulated future drift: modal opens with no textarea or contenteditable -> fails cleanly with DriftReport',
    expectOutcome: 'drifted',
    expectFailedStepId: 'fill-note-input',
    html: `<main><h1>Jane Doe</h1><button aria-label="Invite Jane Doe to connect">Connect</button></main>`,
    setup: doc => {
      doc.querySelector('button')!.addEventListener('click', () => {
        doc.body.insertAdjacentHTML(
          'beforeend',
          `<dialog data-testid="dialog" open><p>Upgrade to Premium to add a note</p></dialog>`
        );
      });
    },
  },
];
