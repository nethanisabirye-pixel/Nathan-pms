import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const supabase = createClient(
  'https://lunzzmmdymivusdnhusi.supabase.co',
    'sb_publishable_sQ-Tm7rVfSiilI4WKJ_fYA_QtzYTrMm'
    );

    const form = document.getElementById('loginForm');
    const message = document.getElementById('message');

    form.addEventListener('submit', async (event) => {
      event.preventDefault();

        const email = document.getElementById('email').value.trim();
          const password = document.getElementById('password').value;

            message.textContent = 'Signing in...';

              const { data, error } = await supabase.auth.signInWithPassword({
                  email,
                      password
                        });

                          if (error) {
                              message.textContent = error.message;
                                  return;
                                    }

                                      message.textContent = 'Login successful! Welcome to NATHAN PMS.';
                                      });
                                      const forgotLink = document.querySelector('.forgot');

                                      forgotLink.addEventListener('click', async (event) => {
                                        event.preventDefault();

                                          const email = document.getElementById('email').value.trim();

                                            if (!email) {
                                                message.textContent = 'Please enter your email address first.';
                                                    return;
                                                      }

                                                        message.textContent = 'Sending password reset email...';

                                                          const { error } = await supabase.auth.resetPasswordForEmail(email, {
                                                              redirectTo: 'https://nethanisabirye-pixel.github.io/Nathan-pms/reset-password.html'
                                                              });
                                                          })

                                                            if (error) {
                                                                message.textContent = error.message;
                                                                    return;
                                                                      }

                                                                        message.textContent = 'Password reset email sent. Check your inbox.';
                                                                        });